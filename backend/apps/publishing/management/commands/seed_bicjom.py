from django.core.management.base import BaseCommand

from apps.venues.models import ArticleType, Section, Venue


class Command(BaseCommand):
    help = "Create (or update) the BIC Journal of Management with its NepJOL settings."

    def handle(self, *args, **opts):
        venue, created = Venue.objects.update_or_create(
            slug="bic-jom",
            defaults={
                "kind": Venue.Kind.JOURNAL,
                "name": "BIC Journal of Management",
                "short_name": "BIC JoM",
                "code": "BICJOM",
                "tagline": "A peer-reviewed multidisciplinary journal of the Research "
                "Management Cell, Boston International College",
                "issn_online": "2976-1174",
                "publisher": "Research Management Cell, Boston International College",
                "publishing_host": Venue.PublishingHost.NEPJOL,
                "nepjol_path": "bicjom",
                "oai_endpoint": "https://www.nepjol.info/index.php/bicjom/oai",
                "doi_prefix": "10.3126",
                "default_license": Venue.License.CC_BY_4,
            },
        )
        types = [
            ("Research Article", "ART", True, True),
            ("Review Article", "REV", True, True),
            ("Editorial", "ED", False, False),
        ]
        for order, (name, code, reviewed, can_submit) in enumerate(types):
            ArticleType.objects.update_or_create(
                venue=venue,
                name=name,
                defaults={
                    "code": code,
                    "is_peer_reviewed": reviewed,
                    "author_can_submit": can_submit,
                    "order": order,
                },
            )
        Section.objects.get_or_create(venue=venue, edition=None, title="General")
        self.stdout.write(
            self.style.SUCCESS(f"{'Created' if created else 'Updated'} {venue.name} ({venue.slug})")
        )
