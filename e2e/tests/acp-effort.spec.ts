import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, send, test } from '../src/test.ts'

const effort = (page: Page, name: string) => page.getByRole('button', { name: `Effort: ${name}`, exact: true })

async function pickEffort(page: Page, name: string) {
  await page.getByRole('button', { name: /^Effort: / }).click()
  await page.getByRole('menuitemradio', { name: new RegExp(`^${name}(?:\\s|$)`) }).click()
  await expect(effort(page, name)).toBeVisible()
}

test('an ACP effort is picked before the first message, changed during the chat, and follows the model', async ({ page, agent, launchOrx }) => {
  const own = await launchOrx()
  await own.onboard('', { agentArguments: ['efforts'] })
  const project = await own.createProject('acp-effort')
  const log = () => readFileSync(own.agentLog).toString()
  await project.open(page)
  await expect(effort(page, 'Medium')).toBeVisible()
  await pickEffort(page, 'High')

  agent.script('Start at the picked effort.', [{ hold: 'started' }, { say: 'Started at the picked effort.' }])
  await send(page, 'Start at the picked effort.')
  await agent.reached('started')
  expect(log()).toMatch(/"configId":"effort"[^\n]*"value":"high"/)
  agent.release('started')
  await expect(page.getByText('Started at the picked effort.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeHidden()
  await expect(effort(page, 'High')).toBeVisible()

  await pickEffort(page, 'Low')
  await expect.poll(log).toMatch(/"configId":"effort"[^\n]*"value":"low"/)

  await page.getByRole('button', { name: /Agent and model for this chat: E2E Model/ }).click()
  await page.getByText('E2E Large', { exact: true }).click()
  await expect(page.getByRole('button', { name: /Agent and model for this chat: E2E Large/ })).toBeVisible()
  await expect(effort(page, 'High')).toBeVisible()
  await effort(page, 'High').click()
  await expect(page.getByRole('menuitemradio', { name: /^Max(?:\s|$)/ })).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: /^Low(?:\s|$)/ })).toBeHidden()
  await expect(page.getByRole('menuitem', { name: /^Effort/ })).toBeHidden()
})
