# SSO Setup Guide — KeenStack AI Agent in Microsoft Teams

## Overview

When the KeenStack AI Agent loads inside a Microsoft Teams tab (iframe), authentication
determines whether the user sees the agent directly or a ServiceNow login page first.

---

## Scenario A: Azure AD Federated with ServiceNow (Recommended)

If your ServiceNow instance already uses **Azure AD as its Identity Provider** (via SAML or OIDC),
SSO works automatically:

1. User is already authenticated in Teams via Azure AD
2. Teams tab loads the ServiceNow portal in an iframe
3. ServiceNow redirects to Azure AD for authentication
4. Azure AD recognizes the existing session (same browser context)
5. SAML/OIDC assertion is returned → user is logged in automatically
6. Agent page loads — no login prompt

### Prerequisites

- Azure AD configured as external IdP in ServiceNow (SAML 2.0 or OIDC)
- User accounts exist in both Azure AD and ServiceNow (matched by email)
- Cookie settings configured: `SameSite=None; Secure=true` (see `enable_teams_iframe.js`)

### Verification

- Open the Teams tab → agent should load without a login prompt
- Check ServiceNow session: user should be authenticated as the Azure AD user

---

## Scenario B: No Federation / Separate Authentication

If ServiceNow uses its own local authentication (not federated with Azure AD):

1. User opens the Teams tab
2. ServiceNow login page appears inside the iframe
3. User enters ServiceNow credentials manually
4. Session cookie is set → agent loads

### This Is Acceptable For

- **POC / Demo** — proves the integration works
- **Internal teams** that are comfortable with dual login
- **Environments** where Azure AD federation is not yet configured

### User Experience

- First visit: user sees ServiceNow login form inside Teams
- After login: session persists until cookie expires
- Subsequent visits: may auto-login if session is still valid

---

## Setting Up Azure AD as IdP in ServiceNow (Future SSO)

### Step 1: Enable Multi-Provider SSO Plugin

1. Navigate to **System Definition → Plugins**
2. Search for: `com.snc.integration.sso.multi`
3. Activate the **Multi-Provider SSO** plugin
4. Also activate: `com.snc.integration.sso.multi.installer`

### Step 2: Create Azure AD Identity Provider

1. Navigate to **Multi-Provider SSO → Identity Providers**
2. Click **New**
3. Select **SAML** (or **OIDC** if preferred)

#### For SAML 2.0:

| Field | Value |
|-------|-------|
| Name | Azure AD |
| SSO URL | `https://login.microsoftonline.com/{tenant-id}/saml2` |
| Entity ID / Issuer | `https://sts.windows.net/{tenant-id}/` |
| Certificate | Download from Azure AD → Enterprise App → SAML Signing Certificate |
| NameID Policy | `urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress` |
| User Field | `email` |

#### For OIDC:

| Field | Value |
|-------|-------|
| Name | Azure AD OIDC |
| Client ID | From Azure AD App Registration |
| Client Secret | From Azure AD App Registration |
| Authorization URL | `https://login.microsoftonline.com/{tenant-id}/oauth2/v2.0/authorize` |
| Token URL | `https://login.microsoftonline.com/{tenant-id}/oauth2/v2.0/token` |
| JWKS URL | `https://login.microsoftonline.com/{tenant-id}/discovery/v2.0/keys` |

### Step 3: Configure Azure AD Side

1. Go to **Azure Portal → Azure Active Directory → Enterprise Applications**
2. Create a new application (or use existing)
3. Configure SAML SSO:
   - **Identifier (Entity ID)**: `https://ven08793.service-now.com`
   - **Reply URL (ACS)**: `https://ven08793.service-now.com/navpage.do`
   - **Sign-on URL**: `https://ven08793.service-now.com`
4. Assign users/groups to the application
5. Download the Federation Metadata XML

### Step 4: Auto-Provisioning (Optional)

To automatically create ServiceNow accounts for Azure AD users:

1. In ServiceNow IdP configuration, enable **Auto-Provisioning**
2. Map Azure AD attributes to ServiceNow user fields:
   - `user.email` → `email`
   - `user.givenname` → `first_name`
   - `user.surname` → `last_name`
   - `user.displayname` → `name`
3. Set default roles for auto-provisioned users

### Step 5: Test

1. Open an incognito browser window
2. Navigate to `https://ven08793.service-now.com`
3. Should redirect to Azure AD login
4. After Azure AD auth, should land on ServiceNow authenticated
5. Then test inside Teams tab — should work seamlessly

---

## Troubleshooting

| Issue | Cause | Fix |
|-------|-------|-----|
| Login page in iframe | No SSO configured | Set up Azure AD IdP (above) |
| Blank iframe | X-Frame-Options blocking | Run `enable_teams_iframe.js` |
| Login loop | SameSite cookie issue | Set `glide.cookies.samesite=none` |
| "Refused to display" error | CSP frame-ancestors | Add Teams domains to CSP |
| SSO works in browser but not Teams | Third-party cookie blocking | Ensure `SameSite=None; Secure` |
| User created but no access | Missing roles | Configure auto-provisioning roles |
