extends Node3D
## Each chapter owns all its scenery, cast, and transient state. Movement in
## metres, +Z forward, negative Z toward the sea. All timing in game seconds.
var g # Expedition. Provides player, camera, hud, score, chapters and save slots
var stage := 0
var elapsed := 0.0
var ground_source
var cast := {}
var last_prompt := ""
var timer := 0.0
func ground(x: float,z: float) -> float:
	return ground_source.ground(x,z) if ground_source else 0.0

func at(x: float, z: float, h := 0.0) -> Vector3:
	return Vector3(x,ground(x,z)+h,z)

func person(id: String, model: String, x: float, z: float, yaw := 0.0, pose := "idle"):
	var a = g.person(model,false)
	add_child(a)
	a.position = at(x,z)
	a.rotation.y = yaw
	a.movement.focus=g.player
	_fit_grade(a)
	a.play(pose)
	cast[id] = a
	return a

func arrive(x: float,z: float,yaw := 0.0):
	g.spawn_at(at(x,z),yaw)

func line(who: String, text: String):
	g.say(who,text)

func face(a: Node3D, target: Vector3, dt := 1.0):
	var off := target - a.position
	if off.length_squared() > 0.001:
		a.rotation.y = lerp_angle(a.rotation.y,atan2(off.x,off.z),minf(1,dt * 8))

# Sample the same height field used by the chapter, clear of noisy mesh detail.
func _fit_grade(a):
	if not ground_source:return
	var x: float=a.position.x
	var z: float=a.position.z
	var dx := ground(x-.25,z)-ground(x+.25,z)
	var dz := ground(x,z-.25)-ground(x,z+.25)
	a.movement.normal=Vector3(clampf(dx,-.38,.38),.5,clampf(dz,-.38,.38)).normalized()

func walk(a: Node3D,to: Vector3,speed: float,dt: float,margin := 0.16) -> bool:
	var off := to - a.position
	off.y = 0.0
	if off.length() <= margin:
		a.motion(0)
		return true
	# Turn over the planted foot before pushing off. Do not slide backwards
	# at full speed during the first half of a reversal.
	face(a,to,dt)
	var along := a.basis.z.dot(off.normalized())
	var pace := speed*lerpf(.075,1.,smoothstep(-.52,.78,along))
	var step := off.limit_length(pace*dt)
	a.position += step
	a.position.y = ground(a.position.x,a.position.z)
	if a.position.distance_squared_to(g.player.position)<266.:_fit_grade(a)
	a.motion(step.length()/maxf(dt,.001),speed>3.9)
	return false

func near(to: Vector3,r := 2.6) -> bool:
	return g.player.position.distance_to(to) <= r

## 'use' is the E tap for this frame. Invisible until close enough.
func offer(to: Vector3, label: String, use: bool, radius := 2.6) -> bool:
	if near(to,radius):
		g.prompt(label)
		return use
	return false

func change(n: int):
	stage = n
	timer = 0.0

func begin(): pass
func step(_dt: float, _use: bool): pass
func tick(dt: float,use: bool):
	timer += dt
	elapsed += dt
	step(dt,use)
