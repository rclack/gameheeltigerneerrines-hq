export interface AuthResult<Client, User> {
  client: Client;
  user: User;
  method: "bearer" | "cookie";
}

export interface AuthAttempt<User> {
  user: User | null;
  error: unknown;
}

export async function authenticateRequestIdentity<Client, User>(
  request: Request,
  dependencies: {
    createCookieClient: () => Promise<Client>;
    createBearerClient: (token: string) => Client;
    getCookieUser: (client: Client) => Promise<AuthAttempt<User>>;
    getBearerUser: (client: Client, token: string) => Promise<AuthAttempt<User>>;
  },
): Promise<AuthResult<Client, User> | null> {
  const authorization = request.headers.get("authorization");
  if (authorization !== null) {
    const match = /^Bearer ([^\s]+)$/.exec(authorization);
    if (!match) return null;
    const token = match[1]!;
    const client = dependencies.createBearerClient(token);
    const { user, error } = await dependencies.getBearerUser(client, token);
    return error || !user ? null : { client, user, method: "bearer" };
  }

  const client = await dependencies.createCookieClient();
  const { user, error } = await dependencies.getCookieUser(client);
  return error || !user ? null : { client, user, method: "cookie" };
}
