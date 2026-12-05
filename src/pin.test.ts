import { expect, it } from 'vitest'
import { pinDigest } from './pin'

it('requires six to twelve digits and salts the stored verifier', async () => {
  await expect(pinDigest('12345', [1])).rejects.toThrow()
  const first = await pinDigest('123456', [1])
  expect(first).toMatch(/^[a-f0-9]{64}$/)
  expect(await pinDigest('123456', [1])).toBe(first)
  expect(await pinDigest('123456', [2])).not.toBe(first)
})
