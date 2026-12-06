from django import forms


class SignupForm(forms.Form):
    """Extra fields collected at registration (allauth calls `signup`)."""

    given_name = forms.CharField(max_length=150)
    family_name = forms.CharField(max_length=150, required=False)
    affiliation = forms.CharField(max_length=255, required=False)
    country = forms.CharField(max_length=2, required=False)
    accept_terms = forms.BooleanField(
        required=True,
        error_messages={"required": "You must accept the Terms of Use and Privacy Policy."},
    )

    def signup(self, request, user):
        user.given_name = self.cleaned_data["given_name"]
        user.family_name = self.cleaned_data.get("family_name", "")
        user.affiliation = self.cleaned_data.get("affiliation", "")
        user.country = (self.cleaned_data.get("country") or "").upper()
        user.save()
        # Consent records (policy versions) are added with the pages app.
