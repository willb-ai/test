extends RefCounted
## Corrections in the actor's unscaled skeleton space, after AnimationPlayer
## evaluates its pose. The original clip still drives every stride and gesture.
const GAITS := ["walk","run","sprint","furrow_l","furrow_r","bear_l","bear_r","limp"]
const REST := ["idle","rest","watch","point","talk","read","wounded"]
const SIDE := ["L","R"]
const ANKLE := .07
var rig: Skeleton3D
var focus: Node3D
var anchor := [Vector3.ZERO,Vector3.ZERO]
var locked := [false,false]
var normal := Vector3.UP
var incline := Vector3.UP
var reach_point := Vector3.ZERO
var reach_weight := 0.
var grip := 0.
var lean := 0.
var twist := 0.
var settle := 0.
var glance := Vector2.ZERO
var voice := 0.
var riding := Vector2.ZERO
var previous_speed := 0.
var previous_yaw := 0.
var stride_phase := .24
var lift := 0.
var fall_speed := 0.
var airborne := 0.
var joints := {}
var _cut_target := 0.
var _cut_start := 0.
var _turn_time := 0.
var _brace := 0.
var _cloth := 0.
var _cut_phase := -1.

func start_cut(yaw: float,side: float):
	_cut_target=side*PI*.5
	_cut_start=yaw
	_turn_time=0.
	_brace=0.
	_cut_phase=-1.

func _pivot(actor,dt: float):
	_turn_time+=dt
	var turn := smoothstep(0.,.322,_turn_time)
	actor.rotation.y=lerp_angle(_cut_start,_cut_target,turn)
	_brace=move_toward(_brace,1. if actor._velocity<.08 else 0.,dt*7.5)
	# Hold the stroke without stopping the mixer's transition from running.
	if actor._velocity<.08:
		if _cut_phase<0.:_cut_phase=actor.player.current_animation_position
		else:actor.player.seek(_cut_phase,true)
	else:_cut_phase=-1.
	# Sink the blade into the sand during the turn, avoiding a full-length
	# slash through the actor when approaching from the opposite side.
	if actor._line_steel:
		actor._line_steel.visible=turn>.46

func _set_boot(ankle: Transform3D,side: float) -> Transform3D:
	var planted := Transform3D(Basis(Vector3.UP,.125*side),Vector3(.124*side,.07,.139*side*signf(_cut_target)))
	var pivot := smoothstep(0.,.322,_turn_time)
	var lift := sin(PI*clampf(pivot*2.-(.0 if side*_cut_target<0. else 1.),0.,1.))
	planted.origin.y+=.068*lift*absf(sin(.5*(_cut_target-_cut_start)))
	return ankle.interpolate_with(planted,smoothstep(0.,1.,_brace))

func joint(id: String) -> int:
	if not joints.has(id): joints[id]=rig.find_bone(id)
	return joints[id]

func bend(id: String,angles: Vector3):
	var bone := joint(id)
	var rotation := rig.get_bone_pose_rotation(bone)
	rig.set_bone_pose_rotation(bone,(rotation*Quaternion.from_euler(angles)).normalized())

func aim(id: String,rot: Quaternion):
	var bone := joint(id)
	var parent := rig.get_bone_global_pose(rig.get_bone_parent(bone)).basis
	rig.set_bone_pose_rotation(bone,(parent.get_rotation_quaternion().inverse()*rot).normalized())

func pose(id: String) -> Transform3D:
	return rig.get_bone_global_pose(joint(id))

# Solve a limb in its natural plane. Swing the joints from the animated
# directions, preserving bone lengths and axial twist. The heel/palm keeps its
# own orientation rather than inheriting the whole knee/elbow rotation.
func solve(a: String,b: String,end: String,target: Vector3,pole: Vector3,orientation: Quaternion):
	var upper := pose(a)
	var lower := pose(b)
	var first := lower.origin-upper.origin
	var last := pose(end).origin-lower.origin
	var delta := target-upper.origin
	if delta.length_squared()<.0001:return
	var reach := clampf(delta.length(),absf(first.length()-last.length())+.015,first.length()+last.length()-.001)
	var along := delta.normalized()
	var out := pole.slide(along)
	if out.length_squared()<.0001:out=Vector3.RIGHT.slide(along)
	var proj := (first.length_squared()-last.length_squared()+reach*reach)/ (2.*reach)
	var elbow := along*proj+out.normalized()*sqrt(maxf(0.,first.length_squared()-proj*proj))
	var fore := along*reach-elbow
	aim(a,Quaternion(first.normalized(),elbow.normalized())*upper.basis.get_rotation_quaternion())
	aim(b,Quaternion(last.normalized(),fore.normalized())*lower.basis.get_rotation_quaternion())
	aim(end,orientation)

# The captain's scabbard runs from the hip down and behind him. The left
# hand sweeps across this diagonal in an unarmed walk cycle. Lift from the
# shoulder toward the outside of the sword as the sleeve approaches it.
func clear_scabbard():
	var hip := pose("hips")
	var local := hip.affine_inverse()
	var shoulder := pose("upperArmL")
	var pivot := local * shoulder.origin
	var angle := 0.
	for bone in ["foreArmL","handL","md2L","pk2L","ix2L"]:
		var p: Vector3 = local * pose(bone).origin
		var along := clampf((.03-p.y)/.799,-.19,.93)
		var dz := absf(p.z-(.084-.355*along))
		var clearance := .085 if bone=="foreArmL" else (.079 if bone=="handL" else .061)
		var go := 1.-smoothstep(.05,.16,dz)
		var lift := (.214+.211*along+clearance-p.x)/maxf(.23,pivot.y-p.y)
		angle=maxf(angle,lift*go)
	if angle>.0001:
		var turn := Quaternion(hip.basis.z.normalized(),minf(.31,angle))
		aim("upperArmL",turn*shoulder.basis.get_rotation_quaternion())

func hand():
	var w := maxf(grip,reach_weight)
	if w<.001:return
	var r := pose("handR")
	# Steady the shaft with the elbow tucked back; wrist stays below shoulder
	# height and free of the flank even as the chest twists on the backstroke.
	var goal := Vector3(-.36,1.08+(pose("hips").origin.y-.89)*.54,.278)
	var rotation := Quaternion(Vector3.RIGHT,-1.44)
	var pick := reach_weight / w
	rotation=rotation.slerp(Quaternion(Vector3.RIGHT,-.25),pick)
	goal=goal.lerp(rig.to_local(reach_point),pick)-rotation*Vector3(.024,-.083,.004)
	var pole := Vector3(-.46,-.84,-.42)
	solve("upperArmR","foreArmR","handR",r.origin.lerp(goal,w),pole,r.basis.get_rotation_quaternion().slerp(rotation,w))
	for finger in ["ix","md","rg","pk"]:
		for i in 3:
			var j := joint(finger+str(i+1)+"R")
			var curl := Quaternion(Vector3.BACK,1.34 if i==1 else .85)
			rig.set_bone_pose_rotation(j,rig.get_bone_pose_rotation(j).slerp(curl,grip))

func footing(s: int,moving: bool,ankle: Transform3D,up: Vector3,compression: float):
	var side: String=SIDE[s]
	var foot := ankle.origin
	var contact := 1.-smoothstep(.08,.145,foot.y)
	# A heel or toe in stance should stay in the same place relative to
	# the ground. Never drag an anchor through a pivot or scripted teleport.
	if not moving or contact<.06:
		locked[s]=false
	elif not locked[s]:
		anchor[s]=rig.to_global(foot)
		locked[s]=true
	if locked[s]:
		var err: Vector3=rig.to_local(anchor[s])-foot
		err.y=0.
		if err.length_squared()>.036: locked[s]=false
		else: foot+=err.limit_length(.081)*contact*(1.-smoothstep(.105,.19,err.length()))
	var slope := -(foot.x*up.x+foot.z*up.z)/maxf(up.y,.66)
	var roll := Quaternion(Vector3.UP,up)
	var angle := Quaternion.IDENTITY.slerp(roll,contact)*ankle.basis.get_rotation_quaternion()
	foot.y+=clampf(slope,-.18,.21)*(.6+.4*contact)+maxf(0.,ANKLE-foot.y)
	# Additional clearance for the swinging toe on the steeper steps.
	foot.y+=smoothstep(.09,.22,ankle.origin.y)*minf(.06,absf(up.z)*.14)
	if (absf(slope)+compression)<.0005 and not locked[s]:return
	var pole := Vector3(.11 if s==0 else -.11,0.,1.)
	solve("thigh"+side,"shin"+side,"foot"+side,foot,pole,angle)

func posture(actor,delta: float):
	var moving: bool=actor.current in GAITS
	var velocity: float=actor._velocity if moving else 0.
	var accel := (velocity-previous_speed)/maxf(delta,.001)
	var turn := wrapf(actor.rotation.y-previous_yaw,-PI,PI)/maxf(delta,.001)
	previous_yaw=actor.rotation.y
	previous_speed=velocity
	var ease := 1.-exp(-delta*10.)
	var load := clampf(velocity*.29,0.,1.)
	lean=lerpf(lean,clampf(accel*.006,-.11,.18),ease)
	twist=lerpf(twist,clampf(turn*.037,-.215,.215)*load,ease)
	incline=incline.lerp(normal,ease).normalized()
	var up: Vector3=actor.global_basis.orthonormalized().transposed()*incline
	var pick := reach_weight
	var drop := clampf(.685-.84*rig.to_local(reach_point).y,.08,.56) if pick>0. else 0.
	var crouch := drop*pick+settle
	var incl := -up.z*.26*load
	var hips := joint("hips")
	var pos := rig.get_bone_pose_position(hips)
	var left := pose("footL")
	var right := pose("footR")
	if _brace>0.:
		left=_set_boot(left,1.)
		right=_set_boot(right,-1.)
		moving=_brace<.15
		pos.y=lerpf(pos.y,.851,_brace)
		bend("spine",Vector3(.051+.014*sin(actor._clock*2.4),0.,0.)*_brace)
	# Lower the hips when stepping across or down a grade, or after impact.
	crouch+=minf(.094,absf(up.x)*.088+absf(up.z)*.138)
	pos+=Vector3(-pick*.066,-crouch,-.078*pick)
	rig.set_bone_pose_position(hips,pos)
	bend("hips",Vector3(.39*pick,0.,-twist*.23))
	bend("spine",Vector3(.35*pick+lean+incl+settle*1.16,twist*.62,-twist*.69))
	bend("chest",Vector3(.33*pick,twist*.28,-twist*.24))
	bend("neck",Vector3(-lean*.5-incl*.56-.2*pick,twist*.61,twist*.38))
	if pick>.001:
		bend("upperArmL",Vector3(-.33,.02,.87)*pick)
		bend("skirtF",Vector3(-1.55*pick,0.,0.))
		bend("skirtB",Vector3(-.48*pick,0.,0.))
		bend("cloak1",Vector3(.18*pick,0.,0.))
		bend("cloak2",Vector3(-.93*pick,0.,0.))
	footing(0,moving,left,up,crouch+absf(twist)+_brace)
	footing(1,moving,right,up,crouch+absf(twist)+_brace)

func response(actor,dt: float):
	var t: float=actor._clock
	var ease := 1.-exp(-dt*6.)
	var target := Vector2.ZERO
	var listening: bool=actor.current in ["watch","idle","rest","talk","wounded"]
	if listening and is_instance_valid(focus) and focus.visible:
		var offset: Vector3=actor.to_local(focus.global_position)
		var yaw := atan2(offset.x,offset.z)
		var close := (1.-smoothstep(2.9,7.5,offset.length()))*(1.-smoothstep(1.04,1.67,absf(yaw)))
		var pitch := atan2(offset.y+.1,maxf(.4,Vector2(offset.x,offset.z).length()))
		target=Vector2(clampf(-pitch,-.26,.32),clampf(yaw,-.87,.87))*close
	if listening:
		# A new focus settles first at the face, then through the shoulders.
		var shift := smoothstep(.47,.86,sin(t*.932))*sin(t*1.746)
		target+=Vector2(.022*cos(t*1.14),.14*shift)*(1.-minf(1.,target.length()*2.))
	glance=glance.lerp(target,ease)
	voice=move_toward(voice,1. if actor._speaking>.04 or actor.current=="talk" else 0.,dt*4.4)
	if glance.length_squared()+voice<.0001:return
	var stress := (.7*sin(t*6.1)+.3*sin(t*10.4))*voice
	var accent := Vector2(.061*stress,.056*voice*cos(t*3.))
	bend("head",Vector3(glance.x*.54+accent.x,glance.y*.42+accent.y,.045*stress))
	bend("neck",Vector3(glance.x*.46,glance.y*.43,.027*voice))
	bend("chest",Vector3(.019*stress,glance.y*.15,0.))
	if voice>.001 and listening:
		var side := "L" if actor.carrying or actor.role in ["soto","ruiz","soldier","guard","jaren"] else "R"
		var emphasis := .5+.32*sin(t*4.7)+.18*sin(t*7.64)
		var out := 1. if side=="L" else -1.
		bend("upperArm"+side,Vector3(-.22*emphasis,0.,out*.115)*voice)
		bend("foreArm"+side,Vector3(-.12-.47*emphasis,-out*.19,0.)*voice)
		bend("hand"+side,Vector3(.12*stress,.31*out*emphasis*voice,0.))

func apply(actor,dt: float):
	if not actor.player.is_playing() or not actor.is_visible_in_tree():return
	if not rig:rig=actor.rig
	if actor.current in ["furrow_l","furrow_r"]:
		_pivot(actor,dt)
	else:
		_brace=0.
	if actor.cape and _cloth!=_brace:
		_cloth=move_toward(_cloth,_brace,dt*4.3)
		actor.cape.set_shader_parameter("braced",_cloth)
	if actor.current=="ride":
		bend("spine",Vector3(riding.x,0.,riding.y))
		bend("neck",Vector3(-riding.x*.66,0.,-riding.y*.64))
		return
	var gait: bool=actor.current in GAITS
	if actor.current=="wounded" and actor._joint("hips").y<.79:return
	var standing: bool=actor.current in REST
	var active: bool=gait or standing
	if not active:
		locked[0]=false
		locked[1]=false
		previous_speed=0.
		previous_yaw=actor.rotation.y
		glance=Vector2.ZERO
		voice=0.
		if actor.current not in ["jump","fall"]:return
	if active:
		var near: bool=actor.cape!=null or (is_instance_valid(focus) and actor.global_position.distance_squared_to(focus.global_position)<256.)
		if near:
			posture(actor,dt)
			response(actor,dt)
		elif is_instance_valid(focus) and actor.global_position.distance_squared_to(focus.global_position)<900.:
			response(actor,dt)
	grip=move_toward(grip,1. if actor.carrying else 0.,dt*6.6)
	if grip>0. or reach_weight>0.:hand()
	if actor._sheath and actor._sheath.visible and actor.current in ["watch","rest","walk","run","sprint"]:
		clear_scabbard()

# Source animation clips for stationary actions end on a different pose.
# Ease back over the last few samples instead of jumping to key zero. Do
# this once on the shared library, without per-character tracks or timers.
static func close_cycles(library: AnimationLibrary):
	for action in ["idle","watch","rest","read","talk","point","fall","wounded"]:
		var clip := library.get_animation(action)
		var duration := .56 if action=="point" else minf(.64,clip.length*.23)
		var start := clip.length-duration
		for track in clip.get_track_count():
			var kind := clip.track_get_type(track)
			if kind!=Animation.TYPE_ROTATION_3D and kind!=Animation.TYPE_POSITION_3D:continue
			var first = clip.track_get_key_value(track,0)
			for key in range(clip.track_get_key_count(track)-1,0,-1):
				var at := clip.track_get_key_time(track,key)
				if at<start:break
				var amount := smoothstep(start,clip.length,at)
				var value = clip.track_get_key_value(track,key)
				if kind==Animation.TYPE_ROTATION_3D:
					clip.track_set_key_value(track,key,value.slerp(first,amount))
				else:
					clip.track_set_key_value(track,key,value.lerp(first,amount))
