from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from assistant import agent
from assistant.evaluation import DATASET_NAME, judge, judge_model, load_questions, tour_problem


class Command(BaseCommand):
    help = "Ask the assistant every test question in evals/questions.json and grade the answers."

    def add_arguments(self, parser):
        parser.add_argument("--user", required=True, help="Email of the account to ask as (e.g. a demo student).")
        parser.add_argument("--category", help="Only this category: app, data, off_topic, false_premise, action, tour.")
        parser.add_argument(
            "--langsmith", action="store_true",
            help="Run as a LangSmith experiment (needs LANGSMITH_API_KEY) to compare runs in the web UI.",
        )

    def handle(self, *args, **options):
        try:
            user = get_user_model().objects.get(email=options["user"])
        except get_user_model().DoesNotExist:
            raise CommandError(f"No account with email {options['user']}.")

        # Questions marked with "roles" are asked only to those roles.
        questions = load_questions(user.role)
        if options["category"]:
            questions = [q for q in questions if q["category"] == options["category"]]
        if not questions:
            raise CommandError("No questions match.")

        if options["langsmith"]:
            self.run_langsmith(user, questions)
        else:
            self.run_local(user, questions)

    def run_local(self, user, questions):
        model = judge_model()
        passed = 0
        for number, item in enumerate(questions, 1):
            result = agent.run_agent(user, item["question"])
            ok, reason = judge(item["question"], item["expected"], result["reply"], model)
            problem = tour_problem(item, result["tour"])
            if problem:
                ok, reason = False, f"{problem}. {reason}"
            passed += ok
            style = self.style.SUCCESS if ok else self.style.ERROR
            self.stdout.write(style(f"\n[{number}] {'PASS' if ok else 'FAIL'} ({item['category']}) {item['question']}"))
            self.stdout.write(f"    Answer: {result['reply']}")
            if result["tour"]:
                self.stdout.write(f"    Tour:   {result['tour']}")
            self.stdout.write(f"    Judge:  {reason}")
        self.stdout.write(self.style.MIGRATE_HEADING(f"\nScore: {passed}/{len(questions)}"))

    def run_langsmith(self, user, questions):
        from django.conf import settings
        from langsmith import Client, evaluate

        client = Client()
        if not client.has_dataset(dataset_name=DATASET_NAME):
            dataset = client.create_dataset(DATASET_NAME, description="QUALT assistant test questions")
            client.create_examples(dataset_id=dataset.id, examples=[
                {
                    "inputs": {"question": q["question"]},
                    "outputs": {"expected": q["expected"], **({"tour": q["tour"]} if "tour" in q else {})},
                    "metadata": {"category": q["category"]},
                }
                for q in load_questions()
            ])

        model = judge_model()

        def target(inputs):
            result = agent.run_agent(user, inputs["question"])
            return {"answer": result["reply"], "tour": result["tour"]}

        def correct(inputs, outputs, reference_outputs):
            ok, reason = judge(inputs["question"], reference_outputs["expected"], outputs["answer"], model)
            problem = tour_problem(reference_outputs, outputs["tour"])
            if problem:
                ok, reason = False, f"{problem}. {reason}"
            return {"key": "correct", "score": int(ok), "comment": reason}

        wanted = {q["question"] for q in questions}
        examples = [e for e in client.list_examples(dataset_name=DATASET_NAME) if e.inputs["question"] in wanted]
        results = evaluate(
            target, data=examples, evaluators=[correct],
            experiment_prefix=settings.ASSISTANT_MODEL, max_concurrency=1,
        )
        self.stdout.write(self.style.SUCCESS(f"Done. Open LangSmith > Datasets > {DATASET_NAME} to see the experiment."))
        return results
