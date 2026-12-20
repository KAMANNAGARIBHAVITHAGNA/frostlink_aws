import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
  CognitoUserPool,
} from 'amazon-cognito-identity-js';

const USER_POOL_ID = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID ?? '';
const CLIENT_ID = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID ?? '';

export function isCognitoConfigured(): boolean {
  return Boolean(USER_POOL_ID && CLIENT_ID);
}

function getUserPool(): CognitoUserPool {
  if (!USER_POOL_ID || !CLIENT_ID) {
    throw new Error('Amazon Cognito is not configured in environment variables.');
  }
  return new CognitoUserPool({
    UserPoolId: USER_POOL_ID,
    ClientId: CLIENT_ID,
  });
}

export function cognitoSignUp(params: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}): Promise<{ userConfirmed: boolean; email: string }> {
  return new Promise((resolve, reject) => {
    const pool = getUserPool();
    const attrs: CognitoUserAttribute[] = [
      new CognitoUserAttribute({ Name: 'email', Value: params.email }),
      new CognitoUserAttribute({ Name: 'name', Value: params.fullName }),
    ];
    if (params.phone) {
      const normalized = params.phone.replace(/[\s()-]/g, '');
      if (/^\+[1-9]\d{6,14}$/.test(normalized)) {
        attrs.push(new CognitoUserAttribute({ Name: 'phone_number', Value: normalized }));
      }
    }

    pool.signUp(params.email, params.password, attrs, [], (err, result) => {
      if (err || !result) {
        reject(new Error(err?.message ?? 'Unable to create Cognito account.'));
        return;
      }
      resolve({
        userConfirmed: result.userConfirmed,
        email: params.email,
      });
    });
  });
}

export function cognitoConfirmSignUp(email: string, code: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: email, Pool: getUserPool() });
    user.confirmRegistration(code.trim(), true, (err) => {
      if (err) {
        reject(new Error(err.message ?? 'Invalid verification code.'));
        return;
      }
      resolve();
    });
  });
}

export function cognitoResendCode(email: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: email, Pool: getUserPool() });
    user.resendConfirmationCode((err) => {
      if (err) {
        reject(new Error(err.message ?? 'Could not resend verification code.'));
        return;
      }
      resolve();
    });
  });
}

export function cognitoSignIn(email: string, password: string): Promise<{ idToken: string }> {
  return new Promise((resolve, reject) => {
    const user = new CognitoUser({ Username: email, Pool: getUserPool() });
    const authDetails = new AuthenticationDetails({
      Username: email,
      Password: password,
    });

    user.authenticateUser(authDetails, {
      onSuccess: (session) => {
        resolve({ idToken: session.getIdToken().getJwtToken() });
      },
      onFailure: (err) => {
        reject(new Error(err?.message ?? 'Invalid email or password.'));
      },
      newPasswordRequired: () => {
        reject(new Error('Password change required. Please reset your password.'));
      },
    });
  });
}

export function cognitoRefreshSession(): Promise<string | null> {
  if (!isCognitoConfigured()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const current = getUserPool().getCurrentUser();
      if (!current) {
        resolve(null);
        return;
      }
      current.getSession(
        (
          err: Error | null,
          session: { isValid: () => boolean; getIdToken: () => { getJwtToken: () => string } } | null,
        ) => {
          if (err || !session || !session.isValid()) {
            resolve(null);
            return;
          }
          resolve(session.getIdToken().getJwtToken());
        },
      );
    } catch {
      resolve(null);
    }
  });
}

export function cognitoSignOut(): void {
  if (!isCognitoConfigured()) return;
  try {
    const current = getUserPool().getCurrentUser();
    current?.signOut();
  } catch {
    // Ignore storage cleanup errors
  }
}
