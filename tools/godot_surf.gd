## godot --headless --path godot --fixed-fps 60 --script ../tools/godot_surf.gd
## Isolated water physics, no game saves or audio. The full Puná control
## and rescue routes are covered separately by godot_ride.gd.
extends SceneTree

const SEA = preload("res://sea/sea.gd")
var sea = SEA.new()
var contacts := 0
var dry := 50.
var high := -50.
var heel := 0.
var gunwale := 50.
var grounding := 50.
var leap := 0.
var detached := 0
var boundary_error := 0.
var flag_min := 50.
var flag_max := -50.
var peak := 0.
var moved := 0.

func _initialize():
	run.call_deferred()

func tide():
	for x in [-14.,5.,34.]:
		var runup: float = sea.runup_at(x)
		dry = minf(runup,dry)
		high = maxf(runup,high)
		boundary_error = maxf(boundary_error,absf(sea.height_at(x,runup)-runup*.08))
		for step in 32:
			var z := runup-.225*(1+step)
			if sea.height_at(x,z)<=.08*z:
				detached += 1
		peak = maxf(peak,sea.height_at(x,-8.))
	var wash: float = sea.height_at(-13.31,.78)-.08*.78
	flag_min = minf(flag_min,wash)
	flag_max = maxf(flag_max,wash)

func trim(skiff: Node3D):
	heel = maxf(heel,maxf(absf(skiff.rotation.x),absf(skiff.rotation.z)))
	for i in range(-5,6):
		var z := .5*i
		var floor_y := -.32+.75*pow(absf(z/3.2),5.)
		var keel := skiff.to_global(Vector3(0.,floor_y,z))
		grounding = minf(grounding,keel.y-.08*keel.z)
		for side in [-1.,1.]:
			var v := absf(z/3.2)
			var beam := .98*pow(1.-(1. if z>0. else .62)*pow(v,2.4),.8)
			var edge := skiff.to_global(Vector3(side*beam,.55+.32*pow(v,2.5),z))
			gunwale = minf(gunwale,edge.y-sea.height_at(edge.x,edge.z))

func run():
	sea.manual = true
	root.add_child(sea)
	var foot := Node3D.new()
	sea.add_child(foot)
	foot.position = Vector3(-13.31,.08*.78,.78)
	sea.watch_feet(foot)
	sea.wave_impact.connect(func(): contacts+=1)
	var skiff: Node3D = sea.spawn_boat("longboat",Vector3(5.,0.,-32.),.06)
	var ship: Node3D = sea.spawn_boat("caravel",Vector3(8.,0.,-48.),.14)
	for i in 2400:
		var y := skiff.position.y
		var old := ship.position.y
		skiff.position.z = move_toward(skiff.position.z,-1.8 if i<1600 else -32.,(4.1 if i<1600 else 2.3)/60.)
		sea.advance(1./60.)
		moved += absf(ship.position.y-old)
		leap = maxf(leap,absf(skiff.position.y-y))
		trim(skiff)
		tide()
	print("Runup ",dry," to ",high," m, peak ",peak,", foot contacts ",contacts,
		", detached samples ",detached,", boundary error ",boundary_error,", flag wet depth ",flag_min," to ",flag_max)
	print("Boat rim clearance ",gunwale,", keel above sand ",grounding,", heel ",rad_to_deg(heel),
		", largest heave/frame ",leap,", ship travel ",moved)
	var ok := dry<-.5 and high>2.8 and peak>.56 and boundary_error<.00001 and detached==0
	ok = ok and flag_min<-.08 and flag_max>.12 and contacts>=4 and contacts<=8
	ok = ok and gunwale>.02 and grounding>-.08 and leap<.08 and heel<.39 and moved>3.
	sea.queue_free()
	await process_frame
	print("PASS surf" if ok else "FAIL surf")
	quit(0 if ok else 1)
