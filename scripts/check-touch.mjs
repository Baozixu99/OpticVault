import assert from 'node:assert/strict'

// Send browser input, not DOM events: only the former exercises native scrolling.
export async function gesture(session, from, to) {
  const dispatch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await dispatch('touchStart', from)
  try {
    for (let i = 1; i <= 10; i++) {
      await dispatch(
        'touchMove',
        from.map(({ x, y }, j) => ({
          x: x + ((to[j].x - x) * i) / 10,
          y: y + ((to[j].y - y) * i) / 10,
          id: j,
        })),
      )
    }
  } finally {
    // Hold briefly at the end to avoid a kinetic fling into the next test.
    await new Promise((resolve) => setTimeout(resolve, 180))
    await dispatch('touchEnd', [])
  }
}

export async function swipeCards(page, session) {
  const distances = {}
  for (const order of [2, 7, 15, 17, 21, 24]) {
    const card = page.locator('.card').nth(order - 1)
    await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const canvas = card.locator('canvas').first()
    await canvas.waitFor()
    await page.waitForTimeout(340)
    const box = await canvas.boundingBox()
    const x = box.x + box.width * 0.5,
      y = box.y + box.height * 0.75
    const initial = await page.evaluate(() => scrollY)
    await gesture(session, [{ x, y, id: 0 }], [{ x, y: y - 104 }])
    await page.waitForTimeout(160)
    const delta = (await page.evaluate(() => scrollY)) - initial
    assert(delta > 45, 'Swipe blocked at ' + order + ' (' + delta + 'px)')
    distances[order] = delta
  }
  console.log('Canvas swipe scroll distances (px)', JSON.stringify(distances))
}
