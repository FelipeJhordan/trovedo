import { requireOptionalNativeModule } from 'expo';

export interface GoogleAuthModule {
  authorize(interactive: boolean): Promise<string | null>;
  clearToken(token: string): Promise<null>;
}

/** null no Expo Go, na web e no iOS: o módulo só existe no app Android compilado. */
export default requireOptionalNativeModule<GoogleAuthModule>('GoogleAuth');
