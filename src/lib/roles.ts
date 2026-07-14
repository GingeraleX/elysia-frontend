/**
 * Who the reader is.
 *
 * The role check was written out in five places, and the two ways of writing
 * it disagreed about casing: one compared the role as it came, two uppercased
 * it first. A gate that depends on how the role happens to be spelled is a
 * gate that will eventually let the wrong person through — so the comparison
 * lives here, once, and every caller asks the same question the same way.
 *
 * The roles come from the account table as `USER`, `ADMIN` or `OWNER`, and
 * the comparison is case-insensitive anyway: a role read from a token or a
 * stale localStorage entry should not decide who may open the owner's views.
 */

/** The reader owns this deployment. */
export function isOwnerRole(role: string | null | undefined): boolean {
  return normalise(role) === "OWNER";
}

/** The reader administers the tenant, or owns the deployment. */
export function isAdminRole(role: string | null | undefined): boolean {
  const value = normalise(role);
  return value === "ADMIN" || value === "OWNER";
}

function normalise(role: string | null | undefined): string {
  return (role ?? "").trim().toUpperCase();
}
