"""Names of the photos the robot serves."""

import re

PHOTO_NAME = re.compile(r"^[a-z0-9_.-]+\.jpe?g$")
