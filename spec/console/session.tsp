import "@typespec/http";

using Http;

/**
 * The internal console: the records behind every benchmark, for the staff who run, review and publish evaluations.
 * Only members sign in. Signing in sets the session cookie, and every console operation but the session's own answers
 * 401 without it; an operation the member's role does not allow answers 403.
 */
namespace AegisBench.Console;

/** The cookie that carries a signed-in session. */
model SessionCookie is ApiKeyAuth<ApiKeyLocation.cookie, "aegis_console">;

/** Service credential sent by the Console gateway to the internal Display service. */
model DisplayBearer is BearerAuth;

@error
model DisplayUnavailableError {
  @statusCode _: 503;
  message: string;
}

/** The request carries no signed-in session. */
@error
model SignInRequiredError {
  @statusCode _: 401;
  message: string;
}

/** The account is not a member, or the password does not match. */
@error
model SignInFailedError {
  @statusCode _: 401;
  message: string;
}

/** The signed-in member's role does not allow the operation. */
@error
model ForbiddenError {
  @statusCode _: 403;
  message: string;
}

/** An account name: letters, digits, dots, underscores and hyphens, such as "lin.fang". The hyphen is escaped so that browsers can check the pattern in a form field too. */
@pattern("^[A-Za-z0-9._\\-]{1,64}$")
scalar AccountName extends string;

/**
 * What a member may do. Every member reads everything; editors also draft, publish and restore releases and draft and
 * review reports; administrators also manage the members and the settings.
 */
enum Role {
  admin,
  editor,
  viewer,
}

/** What the signed-in member may change, as their role allows; the pages offer only these. */
model Abilities {
  /** Review trajectory analysis, manage releases, and draft, submit, review and discard reports */
  edit: boolean;

  /** Manage the members and the settings */
  administer: boolean;
}

model ConsoleUser {
  account: AccountName;

  /** The member's name, as colleagues know them */
  name: string;

  /** Up to two letters standing for the account, as its avatar shows them */
  initials: string;

  role: Role;
  can: Abilities;
}

/** An account the demo suggests signing in with. */
model DemoAccount {
  account: AccountName;
  role: Role;
}

/** What a demo server tells whoever opens the console: the password every member signs in with, and an account of each role. */
model DemoHint {
  password: string;
  accounts: DemoAccount[];
}

/** Who is signed in on this browser; no user when nobody is. */
model SessionState {
  user?: ConsoleUser;

  /** Only a demo server gives it, whoever is signed in */
  demo?: DemoHint;
}

model SignInRequest {
  account: AccountName;
  password: string;
}

@route("/console/session")
interface ConsoleSession {
  /**
   * Who is signed in. A demo server may sign a browser that has neither signed in nor out in as its demo member, when
   * that account is still a member; the response then sets the session cookie.
   */
  @get read(): SessionState;

  /** Signs in: the response sets the session cookie */
  @post signIn(@body request: SignInRequest): SessionState | SignInFailedError;

  /** Signs out: the response clears the session cookie */
  @delete signOut(): SessionState;
}
