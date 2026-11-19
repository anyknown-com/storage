import type { OwnershipRule } from "../../ownership/types";

const emails = "(select email from me union select lower(email) from me)";

export function ruleCondition(
  rule: OwnershipRule,
  personId: () => string,
  ownedRows: (table: string) => string,
): string {
  const column = `"${rule.column}"`;

  switch (rule.kind) {
    case "person-id":
      return `${column} = ${personId()}`;
    case "person-email":
      return `${column} in ${emails}`;
    case "auth-user-id":
      return `${column} = (select auth_user_id from me)`;
    case "parent":
      return `${column} in (select "${rule.referencedColumn}" from "${rule.table}" where ${ownedRows(rule.table)})`;
    case "email-otp":
      return `strpos(${column}, '-otp-') > 0 and substr(${column}, strpos(${column}, '-otp-') + 5) in ${emails}`;
    case "session-token":
      return `starts_with("identifier", '${rule.identifierPrefix}') and ${column} in (select "token" from "session" where ${ownedRows("session")})`;
  }
}
