from rest_framework import serializers

# Only the latest turns are sent back to the model to keep requests fast.
MAX_HISTORY = 10


class TurnSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["user", "assistant"])
    content = serializers.CharField(max_length=4000, trim_whitespace=True)


class ChatSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=2000, trim_whitespace=True)
    history = TurnSerializer(many=True, required=False, default=list)
    # Language of the user's screen, so menu and button names match what they see.
    language = serializers.ChoiceField(choices=["tr", "en"], required=False, default="tr")

    def validate_history(self, value):
        return value[-MAX_HISTORY:]
