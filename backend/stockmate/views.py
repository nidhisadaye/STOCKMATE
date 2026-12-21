
import json

from django.conf import settings
from django.contrib.auth import (
    authenticate,
    get_user_model,
    login,
    logout,
)
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from google.auth.transport import requests
from google.oauth2 import id_token


@ensure_csrf_cookie
@require_GET
def get_csrf_token(request):
    return JsonResponse({"detail": "CSRF cookie set"})


@require_GET
def check_auth(request):
    if request.user.is_authenticated:
        return JsonResponse({
            "authenticated": True,
            "email": request.user.email,
            "name": request.user.get_full_name() or request.user.username,
        })

    return JsonResponse({"authenticated": False})


@require_POST
def email_login(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid request."}, status=400)

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not isinstance(password, str) or not email or not password:
        return JsonResponse(
            {"error": "Email and password are required."},
            status=400,
        )

    User = get_user_model()
    user_record = User.objects.filter(email__iexact=email).first()

    if not user_record:
        return JsonResponse(
            {"error": "Invalid email or password."},
            status=401,
        )

    user = authenticate(
        request,
        username=user_record.get_username(),
        password=password,
    )

    if user is None:
        return JsonResponse(
            {"error": "Invalid email or password."},
            status=401,
        )

    login(request, user)

    return JsonResponse({
        "authenticated": True,
        "email": user.email,
        "name": user.get_full_name() or user.username,
    })


@require_POST
def google_login(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid request."}, status=400)

    credential = data.get("credential")

    if not isinstance(credential, str) or not credential:
        return JsonResponse(
            {"error": "Google credential is required."},
            status=400,
        )

    client_id = settings.GOOGLE_CLIENT_ID

    if not client_id:
        return JsonResponse(
            {"error": "Google login is not configured."},
            status=500,
        )

    try:
        id_info = id_token.verify_oauth2_token(
            credential,
            requests.Request(),
            client_id,
        )
    except ValueError:
        return JsonResponse(
            {"error": "Google token is invalid or expired."},
            status=401,
        )

    if not id_info.get("email_verified"):
        return JsonResponse(
            {"error": "Google email is not verified."},
            status=403,
        )

    email = id_info.get("email", "").strip().lower()

    if not email:
        return JsonResponse(
            {"error": "Google account has no email."},
            status=400,
        )

    User = get_user_model()

    try:
        with transaction.atomic():
            user = User.objects.filter(email__iexact=email).first()

            if user is None:
                username = email

                # Avoid a username collision with an unrelated account.
                if User.objects.filter(username__iexact=username).exists():
                    return JsonResponse(
                        {"error": "Unable to create this account. Contact support."},
                        status=409,
                    )

                user = User.objects.create_user(
                    username=username,
                    email=email,
                    first_name=id_info.get("given_name", ""),
                    last_name=id_info.get("family_name", ""),
                )
                user.set_unusable_password()
                user.save(update_fields=["password"])

            elif not user.has_usable_password():
                # Existing Google-created account: allow Google login.
                pass

            else:
                # Existing password account: do not silently link Google.
                return JsonResponse(
                    {
                        "error": (
                            "An account with this email already exists. "
                            "Please sign in using your email and password."
                        )
                    },
                    status=409,
                )

    except IntegrityError:
        return JsonResponse(
            {"error": "Account creation conflict. Please try again."},
            status=409,
        )

    login(request, user)

    return JsonResponse({
        "authenticated": True,
        "email": user.email,
        "name": user.get_full_name() or user.username,
    })


@require_POST
def user_logout(request):
    logout(request)
    return JsonResponse({"authenticated": False})
