import Capacitor
import LocalAuthentication
import Security

class OpenMetriaBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VaultBiometryPlugin())
    }
}

@objc(VaultBiometryPlugin)
public class VaultBiometryPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VaultBiometryPlugin"
    public let jsName = "VaultBiometry"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "enable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disable", returnType: CAPPluginReturnPromise)
    ]

    private let service = "org.humantrack.local.openmetria.vault-biometry"
    private let account = "vault"
    private let flag = "vaultBiometryEnabled"
    private let enrollmentStateKey = "vaultBiometryEnrollmentState"
    private let invalidatedCode = "biometric_set_changed"
    private var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: service,
         kSecAttrAccount as String: account]
    }

    private func context() -> LAContext {
        let ctx = LAContext()
        ctx.localizedFallbackTitle = ""
        ctx.localizedCancelTitle = nil
        ctx.touchIDAuthenticationAllowableReuseDuration = 0
        return ctx
    }

    private func clearInvalidatedBinding() {
        _ = SecItemDelete(query as CFDictionary)
        let defaults = UserDefaults.standard
        defaults.set(false, forKey: flag)
        defaults.removeObject(forKey: enrollmentStateKey)
    }

    @objc func status(_ call: CAPPluginCall) {
        let ctx = context()
        var error: NSError?
        let available = ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        let defaults = UserDefaults.standard
        var enabled = defaults.bool(forKey: flag)
        if enabled, let savedState = defaults.data(forKey: enrollmentStateKey) {
            let changed = available && ctx.evaluatedPolicyDomainState.map { $0 != savedState } == true
            let noBiometricsEnrolled = !available && error?.domain == LAError.errorDomain &&
                error?.code == LAError.biometryNotEnrolled.rawValue
            if changed || noBiometricsEnrolled {
                clearInvalidatedBinding()
                enabled = false
            }
        }
        call.resolve(["available": available, "enabled": enabled])
    }

    @objc func enable(_ call: CAPPluginCall) {
        guard let secret = call.getString("secret"), !secret.isEmpty,
              let reason = call.getString("reason"), !reason.isEmpty else {
            call.reject("Invalid request")
            return
        }
        let ctx = context()
        var error: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
            call.reject("Biometrics unavailable")
            return
        }
        ctx.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason) { success, _ in
            guard success else {
                call.reject("Biometric authentication failed")
                return
            }
            var accessError: Unmanaged<CFError>?
            guard let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, &accessError) else {
                _ = accessError?.takeRetainedValue()
                call.reject("Cannot protect vault")
                return
            }
            var item = self.query
            item[kSecAttrAccessControl as String] = access
            item[kSecValueData as String] = Data(secret.utf8)
            // Replace only after the user has authenticated.
            let deleted = SecItemDelete(self.query as CFDictionary)
            guard deleted == errSecSuccess || deleted == errSecItemNotFound else {
                call.reject("Cannot update vault protection")
                return
            }
            guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else {
                UserDefaults.standard.set(false, forKey: self.flag)
                call.reject("Cannot protect vault")
                return
            }
            UserDefaults.standard.set(true, forKey: self.flag)
            if let state = ctx.evaluatedPolicyDomainState {
                UserDefaults.standard.set(state, forKey: self.enrollmentStateKey)
            } else {
                UserDefaults.standard.removeObject(forKey: self.enrollmentStateKey)
            }
            call.resolve()
        }
    }

    @objc func unlock(_ call: CAPPluginCall) {
        guard let reason = call.getString("reason"), !reason.isEmpty else {
            call.reject("Invalid request")
            return
        }
        DispatchQueue.global(qos: .userInitiated).async {
            let ctx = self.context()
            ctx.localizedReason = reason
            var error: NSError?
            guard ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
                call.reject("Biometrics unavailable")
                return
            }
            var item = self.query
            item[kSecUseAuthenticationContext as String] = ctx
            item[kSecReturnData as String] = true
            item[kSecMatchLimit as String] = kSecMatchLimitOne
            var result: CFTypeRef?
            let status = SecItemCopyMatching(item as CFDictionary, &result)
            ctx.invalidate()
            guard status == errSecSuccess, let data = result as? Data,
                  let secret = String(data: data, encoding: .utf8) else {
                if status == errSecItemNotFound {
                    self.clearInvalidatedBinding()
                    call.reject("Biometric enrollment changed", self.invalidatedCode)
                } else {
                    call.reject("Biometric unlock failed")
                }
                return
            }
            call.resolve(["secret": secret])
        }
    }

    @objc func disable(_ call: CAPPluginCall) {
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            call.reject("Cannot remove biometric protection")
            return
        }
        UserDefaults.standard.set(false, forKey: flag)
        UserDefaults.standard.removeObject(forKey: enrollmentStateKey)
        call.resolve()
    }
}
