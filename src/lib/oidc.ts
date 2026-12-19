/** Application-specific account admission. Provider parsing lives in oidc-profile. */
export function canOidcCreateAccount(userCount: number): boolean {
    return userCount === 0;
}
