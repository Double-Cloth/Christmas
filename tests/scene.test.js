import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Line3, Vector3 } from 'three'
import { planTree, span, stringLights } from '../src/layout.js'
import { growFir } from '../src/branches.js'
import { makeFir } from '../src/fir.js'
import { makeOrnaments } from '../src/ornaments.js'
import { materials } from '../src/materials.js'
import { smooth } from '../src/shared.js'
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

test('五种成年顶针模型计入最大风偏后仍留在金星下沿以下，木芽刚好抵住内肩', () => {
  const tree = planTree()
  const fir = makeFir(new Group(), tree)
  const mats = materials()
  const { star } = makeOrnaments(new Group(), tree, mats)
  const bottom = new Box3().setFromObject(star, true).min.y
  const sleeve = star.children.find(o => o.material === mats.metal)
  const wall = sleeve.geometry.attributes.position
  const ends = []
  for (let i = 0; i < wall.count; i++) {
    if (Math.hypot(wall.getX(i), wall.getZ(i)) < 1e-6 && wall.getY(i) < 0) ends.push(wall.getY(i))
  }
  const bud = fir.wood[38].b.clone().applyMatrix4(star.matrixWorld.clone().invert())
  assert.ok(Math.hypot(bud.x, bud.z) < 1e-6 && Math.abs(bud.y - Math.min(...ends)) < 1e-6)

  const leader = fir.twigs.reduce((a, b) => a.b.y > b.b.y ? a : b)
  const patch = fir.leaves.patches.find(p => p.parts.includes(leader))
  const j = patch.parts.indexOf(leader)
  assert.deepEqual(patch.variants.map(g => g.index.count / 3), [33, 137, 611, 104, 20])
  for (const mesh of patch.variants) {
    // 从实际实例属性重建每片针叶。两个风项都取最大正向值，涵盖换种与任意停留时间。
    const { origin, axis, traits, position, detail, bearing, daylight } = mesh.attributes
    const step = new Vector3().fromBufferAttribute(axis, j)
    const z = step.clone().normalize()
    const x = new Vector3(z.z + .00001, 0, -z.x).normalize().applyAxisAngle(z, traits.getY(j))
    const y = z.clone().cross(x)
    let top = -Infinity
    for (let k = 0; k < position.count; k++) {
      const p = new Vector3().fromBufferAttribute(origin, j).addScaledVector(step, position.getZ(k))
      const leaf = new Vector3(position.getX(k), position.getY(k), detail.getX(k))
      const s = traits.getW(j) * smooth(.46, .9, position.getZ(k))
      if (s) {
        const hinge = new Vector3(-bearing.getY(k), bearing.getX(k), 0)
        if (hinge.lengthSq()) leaf.applyAxisAngle(hinge.normalize(), Math.asin(s))
      }
      leaf.multiplyScalar(traits.getX(j))
      p.addScaledVector(x, leaf.x).addScaledVector(y, leaf.y).addScaledVector(z, leaf.z)
      const wind = .39 * smooth(.18, 1.81, Math.hypot(p.x, p.z)) + .41 * daylight.getY(j) * detail.getY(k)
      top = Math.max(top, p.y + .3 * .046 * (.125 + .853) * wind)
    }
    assert.ok(top < bottom - .003, `顶针风偏上界 ${top}，星体下沿 ${bottom}`)
  }
})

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
      // 回程方位由手势决定。背向时须沿最短弧逐帧转回，不能在 1.9 秒内跨过半圈。
      const arc = Math.abs(Math.atan2(Math.sin(rig.state.yaw + .396), Math.cos(rig.state.yaw + .396)))
      const swing = Math.hypot(arc, rig.state.pitch + .047)
      const end = 2 + (swing <= .545 ? 1.9 : swing / .207 + .7)
      for (let t = 2; t < end && rig.moving; t += 1 / 60) {
        rig.update(1 / 60, t, false)
        const p = rig.camera.position
        assert.ok(Math.hypot(p.x, p.z) > span(p.y) + .45)
        assert.ok(p.y > terrain(p.x, p.z) + .4)
      }
      assert.ok(!rig.moving)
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
    // 约 132° 的转角按每秒至多 12° 走完整条短弧。
    const minimum = 2.3 * 180 / Math.PI / 12
    rig.update(0, 3 + minimum, false)
    assert.ok(rig.moving)
    rig.update(0, 4 + minimum, false)
    assert.ok(!rig.moving)
    assert.deepEqual(rig.freeView(), rig.front())
  }
})

test('幼枝三个短梢扎在母轴节点上，次生针根逐一落在对应短梢上', () => {
  const root = new Group()
  makeFir(root, planTree())
  const mesh = root.children.find(o => o.geometry?.attributes.growth?.getW(0) < 0)
  const { position, detail } = mesh.geometry.attributes
  // 局部的第三维存在 detail.x。position.z 是沿母枝的生长位置，枝梢和针根须共用它。
  const point = i => new Vector3(position.getX(i), position.getY(i), detail.getX(i))
  const center = i => point(i).add(point(i + 1)).add(point(i + 2)).add(point(i + 3)).multiplyScalar(.25)
  const joints = new Map()
  const buds = []
  for (let i = 0; i < position.count; i++) {
    if (detail.getW(i) || detail.getY(i)) continue
    const at = position.getZ(i)
    if (joints.has(at)) {
      buds.push(i)
      i += 11  // 短梢有三个四边形截面
    } else {
      joints.set(at, center(i))
      i += 3
    }
  }
  assert.equal(buds.length, 3)
  for (const [j, start] of buds.entries()) {
    const at = position.getZ(start)
    const foot = center(start)
    const end = center(start + 8)
    assert.ok(joints.get(at)?.distanceTo(foot) < 1e-7)
    assert.ok(end.distanceTo(foot) > .14)
    assert.ok(center(start + 4).distanceTo(foot.clone().lerp(end, .5)) < 1e-7)
    const next = buds[j + 1] ?? position.count
    const stem = new Line3(foot, end)
    let last = 0, needles = 0
    for (let i = start; i < next; i++) {
      assert.equal(position.getZ(i), at)
      if (detail.getW(i) !== -1 || detail.getY(i)) continue
      const base = point(i).lerp(point(i + 1), .5)
      const t = stem.closestPointToPointParameter(base)
      assert.ok(t > last && t < 1)
      assert.ok(stem.at(t, new Vector3()).distanceTo(base) < 1e-7)
      last = t
      needles++
    }
    assert.equal(needles, 9)
  }
})
