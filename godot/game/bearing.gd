extends RefCounted
## A heading on the pilot's scale, only while travelling. Keep the horizon
## empty while scanning for the sail. Never steer the player's camera.
static func draw(h, g):
	var c = g.chapter
	if not c or g.locked or g.custom_camera or g.action_text or g.note_time > 0.0:
		return
	var mark: Vector3
	var label: String
	var p: Vector3 = g.player.position
	match c.stage:
		0:
			if c.rescued or (p.x < -20. and p.z > 10.):
				label = "Molina  ·  yellow coat by the pot"
				mark = c.molina.position
			else:
				label = "Recover the flag"
				mark = c.recovery.grip()
		1, 5:
			# Use the walker's location, not Ruiz's. Even after a shortcut the
			# needle leads to the next bend rather than back to the guide.
			var up: bool = c.stage == 1
			label = "Climb to the cross" if up else "Return to the boats"
			var path: Array = c.path
			var next := 0 if up else -1
			for i in path.size():
				if p.z > path[i].z - (2. if up else -2.):
					next = i+1 if up else i
			if next < 0:
				mark = c.at(5.5,3.1)
			else:
				mark = path[mini(next,path.size()-1)]
			if not up and p.z < 20. and not c.ashore:
				label = "Watch for Tafur’s boat"
		6:
			label = "Meet Juan Tafur"
			mark = c.captain.position
		8:
			label = "Lead the men onto the sand"
			mark = c.at(0,c.CUT)
		11:
			label = "Cross the line"
			mark = c.at(p.x,c.CUT+3.)
		12:
			if not c.holds:return
			mark = c.people[12].position
			label = "Help Jarén"
		14:
			label = "Return to the fire"
			mark = c.at(-10.,16.)
		_:
			return
	var offset := mark - p
	var axis: Basis = g.cam.global_basis
	var angle := atan2(offset.dot(axis.x),-offset.dot(axis.z))
	var center := Vector2(h.size.x * .5,43.)
	var radius := minf(160., h.size.x*.25)
	h.draw_texture_rect(h.top_shade,Rect2(0,0,h.size.x,112),false,Color(1,1,1,.61))
	h.draw_line(center-Vector2(radius,0),center+Vector2(radius,0),Color("f5e2b79c"),1.3,true)
	for i in range(-4,5):
		var a := center + Vector2(radius*i*.25,0)
		h.draw_line(a,a-Vector2(0,9 if i%4==0 else 4),Color("fff2c9cd"),1.5,true)
	var needle := center + Vector2(radius*clampf(angle/1.32,-1.,1.),0.)
	var dir := Vector2.UP.rotated(angle)
	var l := dir.orthogonal()
	h.draw_colored_polygon([needle+dir*13.,needle-l*8.-dir*9.,needle+dir*(-5.),needle+l*8.-dir*9.],h.INK)
	h.draw_colored_polygon([needle+dir*10.,needle-l*5.-dir*6.,needle-dir*3.,needle+l*5.-dir*6.],h.GOLD)
	h.text(h.BOOK,label,center.x,77,22,h.PAPER,1)
