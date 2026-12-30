package expo.modules.googleauth

import android.content.Intent
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val SCOPE = "https://www.googleapis.com/auth/tasks"
private const val REQUEST_CODE = 7341

// O Play Services guarda a concessão; o app só recebe o token de acesso (nada é gravado aqui).
class GoogleAuthModule : Module() {
  private var pending: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("GoogleAuth")

    // Devolve null se for preciso consentimento e `interactive` for falso, ou se a pessoa cancelar.
    AsyncFunction("authorize") { interactive: Boolean, promise: Promise ->
      val activity = appContext.throwingActivity
      val request = AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(SCOPE))).build()
      Identity.getAuthorizationClient(activity).authorize(request)
        .addOnSuccessListener { result ->
          val intent = result.pendingIntent
          if (!result.hasResolution() || intent == null) {
            promise.resolve(result.accessToken)
          } else if (!interactive) {
            promise.resolve(null)
          } else if (pending != null) {
            promise.reject("ERR_GOOGLE_AUTH", "Autorização já em andamento", null)
          } else {
            pending = promise
            try {
              activity.startIntentSenderForResult(intent.intentSender, REQUEST_CODE, null, 0, 0, 0)
            } catch (e: Exception) {
              pending = null
              promise.reject("ERR_GOOGLE_AUTH", "Não foi possível abrir a tela do Google", e)
            }
          }
        }
        .addOnFailureListener { e -> promise.reject("ERR_GOOGLE_AUTH", describe(e), e) }
    }

    AsyncFunction("clearToken") { token: String, promise: Promise ->
      Identity.getAuthorizationClient(appContext.throwingActivity)
        .clearToken(ClearTokenRequest.builder().setToken(token).build())
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { e -> promise.reject("ERR_GOOGLE_AUTH", describe(e), e) }
    }

    OnActivityResult { activity, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      pending = null
      val data: Intent? = payload.data
      try {
        promise.resolve(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data).accessToken)
      } catch (e: ApiException) {
        if (e.statusCode == CommonStatusCodes.CANCELED) promise.resolve(null)
        else promise.reject("ERR_GOOGLE_AUTH", describe(e), e)
      }
    }
  }

  // só o código numérico: a mensagem do Play Services pode trazer dados da conta
  private fun describe(e: Exception): String =
    if (e is ApiException) "Falha na autorização (${e.statusCode})" else "Falha na autorização"
}
