extends RefCounted
## During a reply stay on the person asking the question. Pick a clear
## eyeline from either shoulder and leave room below for the answers.
var actor
var name:=""
var bounce:OmniLight3D
var previous:Transform3D
var fov:=55.
var side:=1.
var distance:=1.7
var start:=Vector3.ZERO
var time:=0.

func begin(g,subject,label:String):
	if not is_instance_valid(subject):return
	var focus:Vector3=subject.rig.to_global(subject._joint("head"))+Vector3.UP*.025
	var front:Vector3=subject.global_basis.z.normalized()
	var right:Vector3=subject.global_basis.x.normalized()
	var actors:Array=g.chapter.cast.values()
	actors.append(g.hero)
	var space:PhysicsDirectSpaceState3D=g.get_world_3d().direct_space_state
	var best:=.0
	var location:=Vector3.ZERO
	for dz in [1.53,1.16]:
		for dx in [-.71,.71,-1.03,1.03]:
			var eye:Vector3=focus+front*dz+right*dx+Vector3.UP*.096
			var ray:=PhysicsRayQueryParameters3D.create(focus,eye,1)
			if not space.intersect_ray(ray).is_empty():continue
			var score:float=1.9+dz*.22-absf(dx)*.23
			for a in actors:
				if a==subject or not is_instance_valid(a) or not a.visible:continue
				var other:Vector3=a.global_position+Vector3.UP*1.24
				var near:=Geometry3D.get_closest_point_to_segment(other,focus,eye)
				var delta:=Vector2(near.x-other.x,near.z-other.z)
				if absf(other.y-near.y)<.91:score=minf(score,delta.length()*2.1)
			if score>best:
				best=score
				location=eye
				side=signf(dx)
	if best<.75:return
	# A small pool of reflected skylight under a hat or an awning.
	bounce=OmniLight3D.new()
	bounce.omni_range=2.34
	bounce.light_color=Color("ffe3c7")
	bounce.light_energy=.87
	bounce.light_specular=.19
	g.add_child(bounce)
	bounce.position=focus+front*.94+Vector3.UP*.31-right*.43*side
	actor=subject
	name=label
	start=location
	previous=g.cam.transform
	fov=g.cam.fov
	distance=focus.distance_to(start)
	time=0.
	g.hero.motion(0.)
	g.player.velocity=Vector3.ZERO
	g.note_time=0.
	actor.speak(1.52)
	track(g,0.)

func track(g,dt:float):
	if not is_instance_valid(actor):return
	time+=dt
	var t=1.-exp(-time*.59)
	var target:Vector3=actor.rig.to_global(actor._joint("head"))
	var lateral:Vector3=actor.global_basis.x.normalized()
	var eye=start-lateral*side*t*.085
	var focus=target-Vector3.UP*.078-lateral*(.156*side)
	g.cam.position=eye
	g.cam.look_at(focus)
	g.cam.fov=rad_to_deg(2.*atan((.53-.03*t)/distance))

func finish(g):
	if not name:return
	g.cam.transform=previous
	g.cam.fov=fov
	name=""
	if is_instance_valid(bounce):bounce.queue_free()
	actor=null
