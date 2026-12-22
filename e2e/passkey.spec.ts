import { test, expect } from '@playwright/test'
test('platform PRF unlocks offline and password rotation revokes the shortcut', async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      ctap2Version: 'ctap2_1',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      hasPrf: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  await page.goto('http://localhost:4173/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const password = page.getByLabel('Senha', { exact: true })
  await button('Perfil').click()
  await password.fill('old-only-test')
  await button('Definir senha local').click()
  await expect(button('Ativar chave de acesso')).toBeVisible()
  await password.fill('wrong-only-test')
  await button('Ativar chave de acesso').click()
  await expect(page.getByRole('alert')).toContainText('Não foi possível')
  await password.fill('old-only-test')
  await button('Ativar chave de acesso').click()
  await expect(button('Desativar chave de acesso')).toBeVisible()
  await button('Fechar').click()
  await context.setOffline(true)
  await button('Bloquear').click()
  await button('Usar chave de acesso / Use passkey').click()
  await button('Perfil').click()
  await password.fill('new-only-test')
  await button('Trocar senha local').click()
  await expect(button('Ativar chave de acesso')).toBeVisible()
  await button('Fechar').click()
  await button('Bloquear').click()
  await expect(password).toBeVisible()
  await expect(button('Usar chave de acesso / Use passkey')).toHaveCount(0)
  await password.fill('new-only-test')
  await button('Desbloquear / Unlock').click()
  await expect(button('Perfil')).toBeVisible()
})
