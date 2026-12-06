from django import forms

from apps.core.countries import COUNTRIES

from .phone import normalize_phone


class SignupForm(forms.Form):
    """Extra fields collected at registration (allauth calls `signup`)."""

    given_name = forms.CharField(max_length=150)
    family_name = forms.CharField(max_length=150, required=False)
    affiliation = forms.CharField(
        max_length=255, error_messages={"required": "Enter your institution."}
    )
    country = forms.CharField(max_length=2, error_messages={"required": "Choose your country."})
    phone = forms.CharField(max_length=30, error_messages={"required": "Enter your phone number."})
    accept_terms = forms.BooleanField(
        required=True,
        error_messages={"required": "You must accept the Terms of Use and Privacy Policy."},
    )

    def clean_country(self):
        code = self.cleaned_data["country"].upper()
        if code not in COUNTRIES:
            raise forms.ValidationError("Choose your country from the list.")
        return code

    def clean_phone(self):
        return normalize_phone(self.cleaned_data["phone"])

    def signup(self, request, user):
        user.given_name = self.cleaned_data["given_name"]
        user.family_name = self.cleaned_data.get("family_name", "")
        user.affiliation = self.cleaned_data["affiliation"]
        user.country = self.cleaned_data["country"]
        user.phone = self.cleaned_data["phone"]
        user.save()
        # Consent records (policy versions) are added with the pages app.
