# Security Specification — ContaCerta (Multiusuário por Empresa)

## 1. Data Invariants
1. All shared business records (`products`, `ingredients`, `ingredientPriceHistory`, `recipeItems`, `customers`, `sales`, `saleItems`, `payments`) live under `/workspaces/{workspaceId}` and require `request.auth != null && request.auth.token.email_verified == true`.
2. Read (`get`, `list`) on any `/workspaces/{workspaceId}` resource requires `isWorkspaceMember(workspaceId)` (either the workspace owner or a valid `/workspaces/{workspaceId}/members/{request.auth.uid}` document).
3. Write (`create`, `update`, `delete`) on business data requires `canWriteWorkspace(workspaceId)` (`role in ['admin', 'operator']`). Users with `role == 'viewer'` are strictly blocked at the rule level from any mutation.
4. Only `admin` members (or the workspace owner) can rename the workspace, send invites, change member roles, or revoke member access.
5. Joining an external workspace requires a valid `'pending'` invite in `/workspaceInvites/{inviteId}` whose `invitedEmail` matches `request.auth.token.email.lower()` and whose `role` matches the created member role (preventing self-escalation to `admin`).
6. PII (`customers` fields: `phone`, `document`, `address`) is never globally readable and is strictly restricted to verified members of that workspace.
7. All monetary values MUST be strictly typed integers and all timestamps MUST match `request.time`.
8. `ingredientPriceHistory` entries are immutable audit logs (`allow update: if false`) bound to an existing or batched `ingredientId`, and `recipeItems` validate both parent `productId` and `ingredientId`.
9. `errorLogs` entries are immutable (`allow update: if false`); verified workspace members may create logs for their own `ownerId`, while listing, reading, and deleting logs are restricted to workspace admins / Master.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Access**: Reading or writing `/workspaces/{w}/customers/{c}` without auth -> `PERMISSION_DENIED`.
2. **Viewer Write Escalation**: A `viewer` member attempting to create a `sale`, `product`, or `payment` -> `PERMISSION_DENIED`.
3. **Self-Promotion to Admin**: An invited `operator` accepting an invite while passing `role: 'admin'` -> `PERMISSION_DENIED`.
4. **Uninvited Join**: A user creating `/workspaces/{w}/members/{theirUid}` without a matching `'pending'` invite -> `PERMISSION_DENIED`.
5. **Cross-Workspace Leakage**: A member of Workspace A listing `/workspaces/B/customers` -> `PERMISSION_DENIED`.
6. **Email Spoofing on Invite Acceptance**: User B attempting to accept an invite addressed to User A's email -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Updating a product or member with an extra ghost key `{ isVerified: true }` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating a document with invalid ID characters (`../admin`) -> `PERMISSION_DENIED`.
9. **Orphaned Sale / SaleItem**: Creating a `saleItem` without a corresponding `sale` in the same batch -> `PERMISSION_DENIED`.
10. **Negative / Float Price Poisoning**: Creating a product with `unitPriceCents: -500` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Updating a `cancelled` sale back to `open` -> `PERMISSION_DENIED`.
12. **Removing Original Owner**: Attempting to delete `/workspaces/{w}/members/{w}` -> `PERMISSION_DENIED`.
