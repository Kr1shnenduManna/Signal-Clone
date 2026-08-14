"""Shared validation constraints for request schemas."""

USERNAME_PATTERN = r"^[a-zA-Z0-9_.-]{3,32}$"
PHONE_PATTERN = r"^\+?[1-9]\d{7,14}$"
OTP_PATTERN = r"^\d{6}$"
DISPLAY_NAME_MAX = 64
STATUS_MESSAGE_MAX = 200
