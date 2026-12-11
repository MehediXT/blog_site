"""Cache for the public fatwa list.

Entries are keyed by a version number. Changing what is public bumps the
version, so every old entry becomes unreachable at once without calling
``cache.clear()`` (which would also wipe DRF throttle counters and anything
else sharing the cache).
"""
import hashlib

from django.core.cache import cache

VERSION_KEY = 'fatwas:public:version'
LIST_TIMEOUT = 60 * 5


def _version():
    version = cache.get(VERSION_KEY)
    if version is None:
        version = 1
        cache.add(VERSION_KEY, version, timeout=None)
    return version


def list_cache_key(full_path):
    digest = hashlib.sha256(full_path.encode()).hexdigest()
    return f'fatwas:public:list:v{_version()}:{digest}'


def invalidate_public_fatwas():
    try:
        cache.incr(VERSION_KEY)
    except ValueError:
        # Key missing or evicted: start a fresh version that cannot collide
        # with entries written under the default version 1.
        cache.set(VERSION_KEY, 2, timeout=None)
