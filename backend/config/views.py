from django.conf import settings
from django.http import FileResponse, Http404
from django.views.decorators.http import require_safe
from django.views.static import serve


@require_safe
def campus_index(request):
    """Serve the team's interface from the same origin as its API."""
    try:
        page = settings.FRONTEND_INDEX_PATH.open("rb")
    except FileNotFoundError:
        raise Http404("The campus interface is unavailable.")
    return FileResponse(page, content_type="text/html; charset=utf-8")


@require_safe
def frontend_asset(request, path):
    """Serve the built JS/CSS files that dist/index.html loads from /assets/."""
    return serve(request, path, document_root=settings.FRONTEND_DIST / "assets")
