from functools import lru_cache

import jwt

from . import config


@lru_cache
def _jwks():
    return jwt.PyJWKClient(f"{config.SUPABASE_URL}/auth/v1/.well-known/jwks.json")


def verify(token: str) -> dict:
    if config.JWT_SECRET:
        key, algorithms = config.JWT_SECRET, ["HS256"]
    else:
        key, algorithms = _jwks().get_signing_key_from_jwt(token).key, ["ES256", "RS256"]
    return jwt.decode(token, key, algorithms=algorithms, audience="authenticated",
                      issuer=f"{config.SUPABASE_URL}/auth/v1", options={"require": ["exp", "sub"]})
