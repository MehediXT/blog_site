from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from fatwas.cache import invalidate_public_fatwas
from fatwas.models import Publication


@receiver([post_save, post_delete], sender=Publication)
def clear_publication_cache(sender, **kwargs):
    # Invalidate after commit so a concurrent reader cannot re-cache the old
    # rows between the bump and the commit.
    transaction.on_commit(invalidate_public_fatwas)
