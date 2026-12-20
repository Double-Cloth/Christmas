import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Line3, Vector3 } from 'three'
import { planTree, span, stringLights } from '../src/layout.js'
import { growFir } from '../src/branches.js'
import { makeCamera } from '../src/camera.js'
import { terrain } from '../src/clearing.js'
import { along, deerRoute } from '../src/cast/blocking.js'

globalThis.matchMedia = () => ({ matches: false })
after(() => { delete globalThis.matchMedia })

const plan = planTree()
const { wood, twigs } = growFir(plan)
const { lights, cord, ascent } = stringLights(plan, twigs)
const balls = plan.ornaments.filter(o => !['ice', 'bow'].includes(o.type))
const globe = balls.find(o => o.type === 'glass')

test('林间鹿径沿全程和四蹄下方均为缓坡，蹄印取样不遇到陡峭雪壁', () => {
  const maxSlope = Math.tan(12 * Math.PI / 180)
  for (let frame = 0; frame <= 920; frame++) {
    const t = 53.1 + frame / 120
    const {p, yaw} = deerRoute(t)
    assert.equal(p.y, terrain(p.x, p.z))
    for (const side of [-.17, 0, .17]) for (const fore of [-.52, 0, .52]) {
      const {x, z} = along(p, yaw, side, 0, fore)
      const dx = terrain(x + .005, z) - terrain(x - .005, z)
      const dz = terrain(x, z + .005) - terrain(x, z - .005)
      assert.ok(Math.hypot(dx, dz) < .01 * maxSlope, `${t} 秒雪面坡度超过十二度`)
    }
  }
})

test('五颗雪花球各有编号，所有吊绳都连到枝杈，球壳与木枝及邻球留有空隙', () => {
  assert.deepEqual(balls.flatMap(o => o.special ?? []).sort(), [0, 1, 2, 3, 4])
  assert.ok(balls.length >= 45 && balls.length <= 60)
  const line = new Line3(), nearest = new Vector3()
  for (const item of plan.ornaments) {
    if (item.type === 'bow') continue
    assert.ok(wood.some(branch => branch.b.distanceTo(item.anchor) < .00001))
    assert.equal(item.anchor.x, item.point.x)
    assert.equal(item.anchor.z, item.point.z)
    assert.ok(item.anchor.y > item.point.y + item.radius)
  }
  for (const ball of balls) {
    for (const other of balls) {
      if (ball === other) continue
      assert.ok(other.point.distanceTo(ball.point) > ball.radius + other.radius)
    }
    for (const part of wood) {
      line.set(part.a, part.b).closestPointToPoint(ball.point, true, nearest)
      assert.ok(nearest.distanceTo(ball.point) > ball.radius + part.r)
    }
  }
})

test('星火按真实弧长穿过三百个灯座，灯线绕开玻璃球与漆球', () => {
  assert.equal(lights.length, 300)
  assert.equal(lights.filter(bulb => bulb.speed > 0).length, 30)
  for (const [i, lamp] of lights.entries()) {
    const base = lamp.pos.clone()
    base.y -= .038
    assert.ok(!i || lamp.t > lights[i - 1].t)
    assert.ok(cord.getPoint(i / (lights.length - 1)).distanceTo(base) < 1e-6)
    assert.ok(ascent.getPoint(lamp.t).distanceTo(base) < 1e-6)
  }
  for (const p of cord.getPoints(3600)) {
    for (const ball of balls) assert.ok(p.distanceTo(ball.point) > ball.radius + .00335)
  }
  assert.ok(ascent.getPoint((2.74 - 1.4) / 3.1).z < -1.5)
})

test('横竖构图完整，最远缩放环绕时避开雪坡和木屋屋顶', () => {
  const rig = makeCamera()
  for (const [w, h] of [[1920, 1080], [390, 844], [320, 960]]) {
    rig.resize(w, h)
    rig.frame(0)
    const top = new Vector3(0, 10, 0).project(rig.camera)
    const base = new Vector3().project(rig.camera)
    assert.ok(top.y < .9 && base.y > -.9)
    for (const twig of twigs) assert.ok(Math.abs(twig.b.clone().project(rig.camera).x) < .919)
    for (let degree = 0; degree < 360; degree += 2) {
      rig.frame(degree * Math.PI / 180, rig.distance * 1.37, -.32)
      const eye = rig.camera.position
      assert.ok(eye.y > terrain(eye.x, eye.z) + .4)
      assert.ok(Math.hypot(eye.x, eye.z) < 26.01)
    }
  }
})

test('推镜中途拖动与放大不穿枝，退出后恢复原方位和距离', () => {
  const rig = makeCamera()
  rig.resize(1920, 1080)
  for (let step = 1; step <= 38; step++) {
    for (const yaw of [-2, -.51, .28, 1.52]) {
      rig.frame(-.396)
      rig.focus(globe.point, 0)
      rig.update(0, step / 20, false)
      rig.drag(yaw, -.56)
      rig.zoom(.01)
      const eye = rig.camera.position
      assert.ok(Math.hypot(eye.x, eye.z) > span(eye.y) + .45)
      rig.leave(2)
      rig.update(0, 3.9, false)
      assert.ok(Math.abs(rig.state.yaw + .396) < 1e-6)
      assert.ok(Math.abs(rig.state.radius - rig.distance) < 1e-6)
    }
  }
})

test('巡游降速不影响直接拖动，松手余量与帧率无关，短途复位不空等', () => {
  for (const fps of [30, 60, 120, 144]) {
    const rig = makeCamera()
    rig.resize(1920, 1080)
    rig.frame(0)
    for (let i = 1; i <= fps; i++) rig.update(1 / fps, i / fps, true)
    assert.ok(rig.state.yaw > .006 && rig.state.yaw <= .00611)
    rig.drag(.2, .13)
    const {yaw, pitch} = rig.state
    assert.ok(yaw > .206 && pitch > .082)
    rig.release(500, 500)
    for (let i = 1; i <= fps; i++) rig.update(1 / fps, 1 + i / fps, false)
    assert.ok(Math.abs(rig.state.yaw - yaw - .09) < .00002)
    assert.ok(Math.abs(rig.state.pitch - pitch - .04875) < .00002)
    rig.reset(2)
    rig.update(0, 2.8, false)
    assert.ok(!rig.moving)
    assert.ok(Math.abs(rig.state.yaw) < 1e-6)
    rig.frame(-2.3)
    rig.reset(3)
    rig.update(0, 4.6, false)
    assert.ok(rig.moving)
    rig.update(0, 4.9, false)
    assert.deepEqual(rig.freeView(), rig.front())
  }
})
