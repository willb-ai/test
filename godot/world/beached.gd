extends RefCounted
## A broken wave wedges the ash staff across a basalt saddle. The ferrule
## lifts first, then the weight of the soaked fly settles it back on the sand.
const GRIP := .81
const FOOT := Vector2(-13.31,.78)
var level
var g
var pole
var hand
var sway := 0.
var pickup := -1.
var caught := Transform3D.IDENTITY
var hold := Vector3.ZERO
var facing := 0.
var eased := 0.
var roll := 0.
var approach_time := 0.
var start_lens: Transform3D

func setup(scene):
	level=scene
	g=level.g
	pole=level.pennon
	hand=g.hero.mount("R")
	_stranded(0.)

func _stranded(dt:float):
	var sea=level.sea
	var tide:float=sea.height_at(FOOT.x,FOOT.y)
	var sand:float=level.ground(FOOT.x,FOOT.y)
	var lift=clampf(tide-sand,0.,.29)
	sway=lerpf(sway,lift,1.-exp(-dt*7.1))
	var p=Vector3(FOOT.x+.06*sway,sand+.024+sway,FOOT.y+.43*sway)
	# The crown of the stone stays fixed while the lower end rocks.
	var y=(Vector3(-14.65,.63,.50)-p).normalized()
	var x=Vector3(.0,-.9,.41+sway*.87)
	x=(x-y*x.dot(y)).normalized()
	pole.transform=Transform3D(Basis(x,y,x.cross(y)),p)
	var water:float=sea.height_at(-15.28,.83)
	pole.soak(1.,maxf(.08,water+.016),sea.clock)

func grip()->Vector3:
	return pole.position+pole.basis.y*GRIP

func start():
	g.locked=true
	g.custom_camera=true
	start_lens=g.cam.transform
	g.note_time=0.
	g.focus_time=0.
	pickup=0.
	g.player.velocity=Vector3.ZERO
	g.words=""
	g.queue.clear()
	var v:Vector3=grip()-g.player.position
	facing=atan2(v.x,v.z)
	if Vector2(v.x,v.z).length()<.3:facing=g.hero.rotation.y

func _carry_basis()->Basis:
	var out:Vector3=-g.hero.global_basis.x
	var up:Vector3=(Vector3.UP+out*.21-g.hero.global_basis.z*.16).normalized()
	var axis=up.cross(out.cross(up)).normalized()
	return Basis(axis,up,axis.cross(up))

func _approach(dt:float):
	var pose=Basis(Vector3.UP,facing)
	var stance=grip()-pose.z*.44+pose.x*.21
	var d:Vector3=stance-g.player.position
	d.y=0.
	var step=d.limit_length(dt*3.6)
	g.player.velocity=step/dt-Vector3.UP*.6
	g.player.move_and_slide()
	g.hero.rotation.y=lerp_angle(g.hero.rotation.y,facing,1.-exp(-13.*dt))
	g.hero.motion(step.length()/dt)
	if d.length()<.08 or eased>.97:
		g.hero.motion(0.)
		g.player.velocity=Vector3.ZERO
		pickup=.001
	eased+=dt

func _lens(dt:float):
	# Follow the hand down to the cloth, then rise with the staff. The same
	# transform is used to restore the player camera at the end of the pull.
	approach_time+=dt
	var pose=Basis(Vector3.UP,facing)
	var p:Vector3=g.player.position
	var t=smoothstep(.52,1.21,pickup)
	var look=p+pose.z*.29+Vector3.UP*(.84+.58*t)
	var eye=p-pose.x*1.85-pose.z*(2.21+t*1.45)+Vector3.UP*(1.28+.48*t)
	var target=Transform3D(Basis.looking_at(look-eye),eye)
	g.cam.transform=start_lens.interpolate_with(target,smoothstep(0.,.53,approach_time))

func finish_pose():
	# The animation service runs after the physics controller. Attach to the
	# evaluated palm so even a sprint doesn't leave a frame of separation.
	if not level.rescued or level.hoisted or level.strand.hook_time>=0.:return
	if pickup>=0. and pickup<.58:return
	var a=_carry_basis()
	var pos:Vector3=hand.global_position
	if pickup>0.:
		a=caught.basis.slerp(a,smoothstep(.58,1.24,pickup))
		pos=hold.lerp(pos,smoothstep(.58,.68,pickup))
	pole.transform=Transform3D(a,pos-a.y*GRIP)

func update(dt:float)->bool:
	if level.hoisted:return false
	if not level.rescued:
		_stranded(dt)
		return false
	if pickup>=0.:_lens(dt)
	if pickup==0.:
		_stranded(dt)
		_approach(dt)
		return true
	if pickup>0.:
		pickup+=dt
		if pickup<.58:
			_stranded(dt)
			caught=pole.transform
			hold=grip()
			g.hero.reach(hold,smoothstep(0.,.58,pickup))
		else:
			if not g.hero.carrying:
				g.hero.carrying=true
				g.sfx("splash")
				g.score.effect("canvas",-14.)
			var t=smoothstep(.58,1.24,pickup)
			g.hero.reach(hold,1.-smoothstep(.58,1.12,pickup))
			finish_pose()
			pole.soak(1.-t,.09,level.sea.clock)
		if pickup>=1.24:
			pickup=-1.
			g.locked=false
			g.custom_camera=false
			g.yaw=atan2(-g.cam.basis.z.x,-g.cam.basis.z.z)
			g.pitch=asin(g.cam.basis.z.y)
			g.smooth_y=g.player.position.y
			g.boom=4.25
			level._point_out()
		return true
	pole.wet(maxf(0.,1.-roll/38.))
	roll+=dt
	finish_pose()
	return false
