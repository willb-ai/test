extends "res://campaign/chapter.gd"
## The City of Kings, June 1541. Keep the courtyard and sala in the same
## continuous space. The player learns the threshold before having to hold it.

enum { GARDEN, ORANGES, DEPART, SUNDAY, SALA, CRY, RETURN, GUARD, PRESS,
	BREACH, FLOOR, VOICE, VISITOR, QUESTION, ANSWER, BOARD, STROKE, LAST, DARK }
const FRANCISCO := "Francisco Pizarro"
const RADA := "Juan de Rada"
const MARTIN := "Martín de Alcántara"
const KING := "Atahualpa"
const LIME := "eddcc3"
const OCHRE := "b76736"
const BEAM := "633522"
const RED := "842c1c"
const BRASS := "c48b3d"
const CHESS := Vector3(2.85,.84,3.35)
const STAND := Vector3(.04,0,1.15)

var _rand := RandomNumberGenerator.new()
var _hull := StaticBody3D.new()
var _batches := {}
var _fabrics := {}
var _blade: Node3D
var _mark: Node3D
var _chalk: Node3D
var _attackers := []
var _round := 0
var _duelist
var _timed := false
var _struck := false
var _guards := 0
var _beckon := false
var _late := false
var _moment: float
var _voice: Label

func _exit_tree():
	if g and is_instance_valid(g.hero): g.hero.mantle_visible(true)

func begin():
	g.hero.mantle_visible(false)
	_rand.seed = 15410626
	g.light("gold")
	g.music("lament")
	g.speed_scale = .68
	g.follow_dist = 3.3
	add_child(_hull)
	_build_house()
	_batch()
	person("rada","soto",-2.5,-6.35,2.7)
	arrive(-.22,-9.05,-.64)
	g.note("Los Reyes", "Thursday, 23 June 1541")
	line(RADA,"Your Lordship doesn't know me.")
	g.aim(at(-2.5,-6.35,1.56))

func _view(eye: Vector3, target: Vector3, lens := 42.):
	g.custom_camera = true
	g.hero.visible = true
	g.cam.position = eye
	g.cam.look_at(target)
	g.cam.fov = lens

func _orange(n: int):
	g.flags["lima_orange"] = n
	if n == 0:
		g.talk([[FRANCISCO,"Here. These are the first. Mind, they're sharp."],
			[RADA,"I kiss your Lordship's hands."]])
	else:
		g.talk([[FRANCISCO,"What do your people need?"],
			[RADA,"There are ten of us in one house, and one cloak. We take it in turns to go out."],
			[FRANCISCO,"Somebody should have told me."],
			[RADA,"It is your secretary who tells you things. Good day."]])
	change(DEPART)

func _piece(n: int):
	g.flags["lima_piece"] = n
	var replies := [
		["There was no army. I think I knew. I signed it so that it would be over.","Yes. I did that too. A hill, a brother. I wanted it to be quiet."],
		["We broke one Host in three. I ate my piece, and then, year by year, I ate his.","I had a brother. I know how it tastes."],
		["The hand. It was the one good thing I did there, and I was ashamed of it. I told everyone I needed you alive.","I know. I saw your face. I was the only one looking at it."]]
	g.talk([[FRANCISCO,replies[n][0]],[KING,replies[n][1]],
		[FRANCISCO,"I'm sorry. Not for the fire. I am... It was You. All of them. It was You each time."],
		[KING,"That is three pieces."]])
	change(ANSWER)

func step(dt: float,use: bool):
	match stage:
		GARDEN:
			var guest = cast.rada
			face(guest,g.player.position,dt)
			if timer > 9 and not _beckon:
				_beckon = true
				guest.play("beckon")
				g.aim(guest.position+Vector3.UP*1.55)
				line(RADA,"Here, under the orange tree.")
			if offer(guest.position,"Speak to the man under the orange tree",use):
				face(g.hero,guest.position-g.player.position)
				guest.play("talk")
				g.hero.motion(0.)
				g.talk([[FRANCISCO,"Juan de Rada. You've gone grey. They tell me you are buying armour to kill me with."],
					[RADA,"Everyone says your Lordship is collecting lances to kill us."],
					[FRANCISCO,"I am not."],[RADA,"No. And I'm not either."]])
				change(ORANGES)
		ORANGES:
			cast.rada.play("idle")
			g.choice("He has come to your garden in mail. He has not eaten today.",
				["Pick him some oranges","Ask what his people need"],_orange)
		DEPART:
			walk(cast.rada,at(0,-10.4),1.32,dt)
			if timer > 2.2:
				g.talk([[RADA,"I had charge of a prisoner of yours once. You told me to see that he lacked nothing."],
					[FRANCISCO,"I remember."],[RADA,"I think of it when people tell me I am safe."]])
				change(SUNDAY)
		SUNDAY:
			if timer <= dt:
				g.locked = true
				g.fade(1.,.55)
			if timer > .65:
				g.sfx("bell")
				g.light("mist")
				cast.rada.position = at(.05,-10)
				cast.rada.rotation.y = 0.
				person("martin","candia",1.48,3.62,PI)
				person("chaves","guard",-1.8,-1.95,PI)
				arrive(.02,-4.35,0.)
				g.note("Sunday", "26 June 1541   ·   Before noon")
				g.locked = false
				g.fade(0.,.75)
				g.aim(CHESS)
				line(MARTIN,"Francisco. Come inside. By the chessboard.")
				change(SALA)
		SALA:
			face(cast.martin,g.player.position,dt)
			if offer(CHESS,"Join Martín at the chessboard",use,2.65):
				g.locked = true
				g.hero.motion(0.)
				_view(Vector3(2.43,1.39,2.58),CHESS,36)
				g.talk([[MARTIN,"You never talk about Diego."],
					[FRANCISCO,"Hernando wrote to me that it was done. I was at Jauja. I had told the boy his father would come to no harm."],
					[MARTIN,"Did you know?"],[FRANCISCO,"I rode slowly."]])
				change(CRY)
		CRY:
			if timer <= dt:
				g.music("silence")
				for i in range(3):
					var attacker = person("soldier%d"%i,["guard","tafur","soldier"][i],-.66+float(i)*.71,-6.9-float(i)*.83)
					_attackers.append(attacker)
				g.sfx("horn")
				line("From the square","¡Viva el Rey! ¡Mueran tiranos!")
			if timer > 1.65:
				_view(Vector3(-1.08,1.42,1.2),at(.15,-4.6,1.25),49)
				g.talk([["From below","Arm, arm! The men of Chile are coming to kill the Marquis!"],
					[FRANCISCO,"Chaves. Shut that door and hold it."],
					["Francisco de Chaves","Let me speak to them."],
					[MARTIN,"Take your sword. I'll stand with you."]])
				g.locked = false
				g.custom_camera = false
				g.speed_scale = .82
				g.aim(STAND)
				change(RETURN)
		RETURN:
			walk(cast.chaves,at(-1.23,-5.55),1.43,dt)
			walk(cast.martin,at(-.87,.91),1.45,dt)
			if offer(STAND,"Take your place in the doorway",use,1.5):
				g.locked = true
				g.player.velocity = Vector3.ZERO
				g.hero.motion(0.)
				g.hero.rotation.y = PI
				g.music("drums")
				_blade = _sword(g.hero.mount())
				_sword(cast.martin.mount())
				for a in _attackers:
					_sword(a.mount())
				_view(Vector3(.92,2.31,3.82),Vector3(.14,.98,-.75),49)
				line(FRANCISCO,"Next to me, boy. Not in front.")
				change(GUARD)
		GUARD:
			g.player.position = g.player.position.move_toward(STAND,dt*2.7)
			walk(cast.martin,at(-.87,.91),2.,dt)
			cast.martin.rotation.y = PI
			if timer > .48:
				_mark.visible = true
				_mark.scale.x = smoothstep(.48,1.25,timer)
			if timer > 1.3:
				cast.martin.play("block")
				g.hero.play("block")
				_next_attack()
		PRESS:
			_defend(dt,use)
		BREACH:
			if timer <= dt:
				g.music("silence")
				g.hero.play("threshold",.08)
				g.sfx("steel")
				cast.rada.play("thrust")
			if timer > 1.27 and _blade.get_parent() != self:
				_blade.reparent(self)
				_blade.transform = Transform3D(Basis(Vector3.UP,2.54),Vector3(-.86,.027,1.34))
				line(FRANCISCO,"Confession. For the love of God. Confession.")
			_view(Vector3(.62,lerpf(1.89,.26,smoothstep(.4,4.4,timer)),-.49),
				Vector3(0.,g.hero._joint("head").y,.66),46)
			if timer > 4.46:
				g.hero.player.pause()
				change(FLOOR)
		FLOOR:
			if timer > .75:
				g.talk([["","I am here."],[FRANCISCO,"Father. Bless me, Father..."],
					["","You have told me. From the island."],[FRANCISCO,"Then say the words."],["","Look at me."]])
				change(VOICE)
		VOICE:
			if timer <= dt: g.fade(1.,.48)
			if timer > .55:
				for a in cast.values(): a.hide()
				g.light("gold")
				person("visitor","atahualpa_last",.09,-3.3,0.)
				_view(Vector3(.98,.31,.42),Vector3(.02,.62,-1.14),45)
				g.fade(0.,.72)
				change(VISITOR)
		VISITOR:
			if walk(cast.visitor,at(.09,-.53),1.01,dt):
				cast.visitor.play("kneel_down",.18)
				change(QUESTION)
		QUESTION:
			if timer > 3.48:
				cast.visitor.play("kneel")
				_view(Vector3(.54,.37,.65),Vector3(.08,1.04,-.5),34)
				g.talk([[FRANCISCO,"You."],[KING,"You gave me a name, at the end. No one has used it since. I should like to hear it."],
					[FRANCISCO,"...Francisco."],[KING,"Yes, Francisco."],
					[FRANCISCO,"Have you come to watch?"],
					[KING,"When a new lord sat down, old men came and told him about the one before. You sat down after me. I wanted to hear how it went."],
					[FRANCISCO,"Then absolve me."],
					[KING,"I can't. They gave me the water, not the other thing. I was a Christian for as long as it takes to twist a cord."],
					[FRANCISCO,"Are you him? Or is it only my own head?"],
					[KING,"I heard someone call out 'Francisco.' I came. It may have been meant for you."]])
				change(BOARD)
		BOARD:
			g.choice("There was one you were keeping.",["The paper in July","Diego","The hand"],_piece)
		ANSWER:
			if timer <= dt:
				_view(Vector3(-.88,.32,-.09),Vector3(0,.45,.47),44)
				cast.visitor.play("idle",.9)
			if timer > .96:
				walk(cast.visitor,at(2.2,2.8),1.32,dt)
			if timer > 3.6:
				g.sfx("step")
				g.talk([[KING,"There. I have thought about it. It is your turn."],
					[FRANCISCO,"I can't get up."],
					[KING,"No. You drew a line once, and people had to step across it. Draw the other one."]])
				change(STROKE)
		STROKE:
			if timer <= dt:
				cast.visitor.hide()
				_view(Vector3(.015,1.84,.56),Vector3(.015,.01,.37),39)
			g.prompt("Draw the other line")
			if timer > 9. and not _late:
				_late = true
				line(FRANCISCO,"Will it be morning?")
				line(KING,"I always said so. I never knew. They went to sleep.")
			if use:
				g.hero.player.play("threshold")
				g.hero.player.seek(4.48,true)
				_chalk.visible = true
				change(LAST)
		LAST:
			var stroke := smoothstep(.51,1.63,timer)
			_chalk.scale.z = maxf(.001,stroke)
			_chalk.position.z = -.06+.225*stroke
			if timer > 1.74 and timer < 2.45:
				g.hero.player.seek(7.7,true)
			if timer > 5.55:
				g.fade(1.,1.05)
				change(DARK)
		DARK:
			if timer > 3.8 and not _voice:
				var layer := CanvasLayer.new()
				layer.layer = 12
				add_child(layer)
				_voice = Label.new()
				layer.add_child(_voice)
				_voice.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
				_voice.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				_voice.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
				_voice.add_theme_font_override("font",load("res://art/fell.ttf"))
				_voice.add_theme_font_size_override("font_size",36)
				_voice.text = "Francisco."
			if _voice:
				_voice.modulate = Color("f8dfa9")
				_voice.modulate.a = smoothstep(3.8,4.95,timer) * (1.-smoothstep(6.,7.,timer))
			if timer > 7.2:
				g.complete()
				change(-1)

# The blade rising is the cue. A late guard costs the player ground.
# No countdown or health meter. Every timely response earns a riposte.
func _next_attack():
	_duelist = _attackers[_round]
	_struck = false
	_timed = false
	_moment = 0.
	change(PRESS)

func _defend(dt: float,use: bool):
	if _moment == 0.:
		if walk(_duelist,at(.2,-.32),3.9,dt):
			_duelist.play("thrust",.12)
			_duelist.player.speed_scale = .24
			_moment = timer
		walk(cast.rada,at(-.34,-4.1+_round*1.68),3.3,dt)
		return
	var swing := timer - _moment
	if swing < 1.26 and not _timed:
		g.prompt("Parry")
		if use:
			_timed = true
			_guards += 1
			g.hero.play("parry",.045)
			g.sfx("steel")
			_duelist.play("hit",.075)
			_moment = timer - 1.14
	if swing >= 1.26 and not _struck:
		_struck = true
		if _timed:
			g.hero.play("thrust",.08)
		else:
			g.sfx("steel")
			g.hero.play("hit",.06)
			_duelist.player.speed_scale = 1.
	if swing >= 1.67:
		if _timed:
			_duelist.play("drop",.18)
			_duelist.position.x = move_toward(_duelist.position.x,1.07,dt*1.2)
			_duelist.position.z = move_toward(_duelist.position.z,-.5-.75*_round,dt*2.)
		else:
			_duelist.position.x = move_toward(_duelist.position.x,-.95,dt*1.8)
			_duelist.position.z = move_toward(_duelist.position.z,-.5-.75*_round,dt*2.)
			g.player.position.z = move_toward(g.player.position.z,1.55,dt*.45)
			_duelist.play("block")
	if swing < 2.37: return
	_round += 1
	if _round == 1:
		cast.martin.play("drop")
		line(MARTIN,"Francisco!")
	if _round == 2: line(RADA,"Are we to be here all day? Get him out of that door!")
	if _round == 3:
		g.flags["lima_parries"] = _guards
		g.player.position = STAND
		cast.rada.position = at(-.46,-.4)
		change(BREACH)
	else:
		g.hero.play("block")
		_next_attack()

func _material(dye: String, texture := "") -> StandardMaterial3D:
	var key := dye+texture
	if _fabrics.has(key): return _fabrics[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(dye)
	mat.roughness = .78
	if texture.is_empty():
		match dye:
			LIME: texture = "plaster_flaking"
			OCHRE: texture = "plaster"
			BEAM,"5c3125": texture = "wood"
			RED: texture = "linen"
			"94492a": texture = "roof_tile"
			"4b3123": texture = "adobe"
	if texture:
		var folder := "world/tex" if texture in ["wood","flagstone"] else "campaign/lima"
		mat.albedo_texture = load("res://"+folder+"/"+texture+"_c.webp")
		mat.uv1_triplanar = true
		mat.uv1_world_triplanar = true
		mat.uv1_scale = Vector3.ONE*.42
		mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	elif dye in [BRASS,"bfccd6"]:
		mat.roughness = .3
		mat.metallic = .55
	_fabrics[key] = mat
	return mat

func _detail(parent: Node3D,p: Vector3,sz: Vector3,dye: String) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var cube := BoxMesh.new()
	cube.size = sz
	m.mesh = cube
	m.position = p
	m.material_override = _material(dye)
	parent.add_child(m)
	return m

func _sword(socket: Node3D) -> Node3D:
	var weapon := Node3D.new()
	socket.add_child(weapon)
	_detail(weapon,Vector3.ZERO,Vector3(.027,.028,.21),BEAM)
	_detail(weapon,Vector3(0,0,.085),Vector3(.235,.035,.022),BRASS)
	_detail(weapon,Vector3(0,0,-.098),Vector3(.04,.044,.038),BRASS)
	_detail(weapon,Vector3(0,0,.522),Vector3(.036,.008,.872),"bfccd6")
	_detail(weapon,Vector3(0,0,.32),Vector3(.013,.012,.452),"8994a1")
	return weapon

func _solid(p: Vector3,sz: Vector3):
	var collider := CollisionShape3D.new()
	var geom := BoxShape3D.new()
	geom.size = sz
	collider.shape = geom
	collider.position = p
	_hull.add_child(collider)

func _part(p: Vector3,sz: Vector3,dye: String,shape := "cube",angle := Vector3.ZERO,texture := ""):
	var key := [dye,shape,texture]
	if not _batches.has(key): _batches[key] = []
	_batches[key].append(Transform3D(Basis.from_euler(angle).scaled_local(sz),p))

func _block(p: Vector3,sz: Vector3,dye: String,texture := ""):
	_part(p,sz,dye,"cube",Vector3.ZERO,texture)
	_solid(p,sz)

func _batch():
	for key in _batches:
		var geom: PrimitiveMesh
		match key[1]:
			"round":
				geom = CylinderMesh.new()
				geom.height = 1.
				geom.radial_segments = 14
			"pearl","leaf":
				geom = SphereMesh.new()
				geom.radial_segments = 6 if key[1]=="leaf" else 12
				geom.rings = 3 if key[1]=="leaf" else 6
			_:
				geom = BoxMesh.new()
		var pieces := MultiMesh.new()
		pieces.mesh = geom
		pieces.transform_format = MultiMesh.TRANSFORM_3D
		pieces.instance_count = _batches[key].size()
		for i in pieces.instance_count:
			pieces.set_instance_transform(i,_batches[key][i])
		var group := MultiMeshInstance3D.new()
		group.multimesh = pieces
		group.material_override = _material(key[0],key[2])
		add_child(group)
	_batches.clear()

func _orange_tree(x: float,z: float,h: float):
	var base := at(x,z)
	_solid(base+Vector3.UP,Vector3(.7,3.,.7))
	_part(base+Vector3.UP*.12,Vector3(1.56,.24,1.56),OCHRE,"round")
	_part(base+Vector3.UP*.24,Vector3(1.46,.04,1.46),"4b3123","round")
	_part(base+Vector3.UP*.96,Vector3(.23,1.8,.24),BEAM,"round")
	for j in range(8):
		var a := j * TAU/8.
		var limb := Vector3(sin(a),0.,cos(a))
		_part(base+limb*.37+Vector3.UP*1.77,Vector3(.10,1.51,.10),BEAM,"round",Vector3(.65,a,0))
		var center := base+limb*.88+Vector3.UP*(h+_rand.randf_range(-.43,.38))
		for k in 15:
			var cluster := center+Vector3(_rand.randfn(0.,.32),_rand.randfn(0.,.36),_rand.randfn(0.,.33))
			var leaf := "657436" if cluster.y>h else "394b2c"
			_part(cluster,Vector3(.74,.52,.71),leaf,"leaf",Vector3(.34,a,.08))
			for r in 7:
				var offset := Vector3(_rand.randf()-.5,_rand.randf()-.5,_rand.randf()-.5)
				_part(cluster+offset*.75,Vector3(.115,.035,.26),leaf,"leaf",Vector3(_rand.randfn(0.,1.),_rand.randf()*TAU,.13))
			if k%3 == 0:
				_part(cluster-Vector3.UP*.27,Vector3(.138,.148,.136),"fc8d21","pearl")

func _build_house():
	_block(at(0,-1.5,-.16),Vector3(18.,.32,22.),"fff4e3","limestone")
	_block(at(0,-12,1.74),Vector3(18.,3.48,.52),LIME)
	_block(at(0,9,2.4),Vector3(18.,4.8,.55),LIME)
	_block(at(8.4,-1.5,2.4),Vector3(.5,4.8,22.),LIME)
	_block(at(-8.4,-1.5,.73),Vector3(.5,1.46,22.),LIME)
	_block(at(-8.4,-1.5,4.37),Vector3(.5,.86,22.),LIME)
	_solid(at(-8.42,-1.5,2.65),Vector3(.2,2.8,22.))
	for i in range(8):
		var z := -11.64+i*2.9
		_part(at(-8.38,z,2.72),Vector3(.62,2.84,.6),LIME)
		_part(at(-8.3,z,1.47),Vector3(.88,.17,.95),OCHRE)
		_part(at(-8.3,z,3.84),Vector3(.88,.17,.95),OCHRE)
	for side in [-1.,1.]:
		_block(at(4.83*side,0,2.48),Vector3(7.08,4.96,.56),LIME)
		_part(at(4.83*side,0,.24),Vector3(7.09,.48,.595),OCHRE)
		_part(at(1.33*side,0,1.72),Vector3(.24,3.44,.79),BEAM)
		_part(at(1.33*side,0,3.23),Vector3(.47,.25,.9),BRASS)
		_part(at(4.1*side,-2.84,4.28),Vector3(8.45,.2,5.2),"94492a","cube",Vector3(.126,0,0))
		for i in 4:
			var x: float = (1.84+1.92*i)*side
			_block(at(x,-5.,1.9),Vector3(.29,3.8,.29),BEAM,"wood")
			_part(at(x,-5.,.35),Vector3(.53,.7,.53),OCHRE)
			_part(at(x,-5.,3.62),Vector3(.69,.33,.63),OCHRE)
			_part(at(x,-2.45,4.03),Vector3(.26,.35,5.4),BEAM,"cube",Vector3(.126,0,0))
		_orange_tree(side*4.05,-7.7,2.5)
		_orange_tree(side*6.27,-10.,3.05)
		_part(at(side*5.61,-1.35,2.51),Vector3(1.15,2.36,.03),RED)
		_part(at(side*5.61,-1.38,2.51),Vector3(.14,1.55,.03),BRASS)
		_part(at(side*5.61,-1.38,2.82),Vector3(.84,.14,.03),BRASS)
	_part(at(0,-5.,3.88),Vector3(17.46,.34,.35),BEAM)
	_block(at(0,0,4.07),Vector3(2.63,1.87,.56),LIME)
	_part(at(0,0,3.34),Vector3(3.54,.41,.85),BEAM)
	_part(at(0,4.51,4.95),Vector3(17.25,.4,9.62),"5c3125")
	for i in 12:
		_part(at(i*1.46-8.,4.5,4.63),Vector3(.31,.34,9.3),BEAM,"cube",Vector3.ZERO,"wood")
	# Recesses in the sala. A narrow band of patterned tiles runs around the walls.
	for z in [.3,8.7]:
		for i in 42:
			var x := i*.4-8.18
			if z < 1 and absf(x)<1.5: continue
			_part(at(x,z,.57),Vector3(.39,.39,.045),"234953")
			_part(at(x,z,.57),Vector3(.255,.255,.051),LIME,"cube",Vector3(0,0,PI/4.))
	_part(at(0,8.61,2.65),Vector3(.24,2.54,.2),BEAM)
	_part(at(0,8.61,3.12),Vector3(1.59,.22,.21),BEAM)
	_chess()
	# The light comes through high windows. Keep the faces readable under the eaves.
	for p in [at(-3.75,-7.7,3.3),at(-.51,-.9,2.9),at(2.92,2.96,2.35)]:
		var fill := OmniLight3D.new()
		add_child(fill)
		fill.position = p
		fill.light_color = Color("ffd29c")
		fill.light_energy = 2.75
		fill.omni_range = 7.6
		fill.shadow_enabled = p.z > 1.
	# Lintel, doors, carved studs and returning arcade.
	for side in [-1.,1.]:
		var x: float = side*.78
		_part(at(x,-11.62,1.43),Vector3(1.52,2.86,.25),BEAM)
		for i in 6:
			_part(at(x+side*(i-2.5)*.22,-11.46,1.43),Vector3(.041,2.86,.077),"4b3123")
			for h in [0.4,1.3,2.46]:
				_part(at(x+side*(i-2.5)*.22,-11.42,h),Vector3.ONE*.065,BRASS,"pearl")
		_part(at(1.68*side,-11.65,1.5),Vector3(.32,3.0,.56),OCHRE)
		for j in 4:
			var col: float = (1.84+1.92*j)*side
			for h in [.16,.69,3.46,3.77]:
				_part(at(col,-5,h),Vector3(.62,.065,.59),BEAM)
			for k in [-1.,1.]:
				_part(at(col+k*.34,-5,3.39),Vector3(.18,.98,.17),BEAM,"cube",Vector3(0,0,-k*.69))
	_part(at(0,-11.65,3.02),Vector3(4.35,.34,.84),OCHRE)
	# Hand-painted upper courses of the courtyard.
	for i in 45:
		_part(at(i*.385-8.44,-11.7,3.24),Vector3(.265,.265,.08),"234953","cube",Vector3(0,0,.7854))
	_mark = _detail(self,Vector3(.0,.006,.135),Vector3(2.35,.008,.017),"534234")
	_chalk = _detail(self,Vector3(.021,.012,.13),Vector3(.03,.008,.45),"675244")
	_mark.hide()
	_chalk.hide()
	# Whitewashed roofs and bell tower beyond the garden wall.
	for i in 21:
		var h := _rand.randf_range(3.,8.)
		_part(at(-17.-_rand.randf_range(0,7),i*3.8-39.,h*.5),Vector3(5.8,h,4.7),LIME)
		_part(at(-17.,i*3.8-39.,h),Vector3(6.7,.65,5.1),OCHRE)
	_part(at(-24.,-12.,7.),Vector3(4.,14.,4.),OCHRE)
	_part(at(-24.,-12.,14.),Vector3(4.31,5.,4.31),LIME,"pearl")
	_part(at(-24.,-12.,17.),Vector3(.18,2.65,.18),BEAM)
	_part(at(-24.,-12.,17.5),Vector3(.19,.19,1.82),BEAM)

func _chess():
	_block(CHESS-Vector3.UP*.11,Vector3(1.95,.13,1.26),BEAM,"wood")
	_solid(CHESS-Vector3.UP*.46,Vector3(1.81,.79,1.15))
	for x in [-.79,.79]:
		for z in [-.46,.46]:
			_part(CHESS+Vector3(x,-.48,z),Vector3(.14,.69,.14),BEAM,"round")
	_part(CHESS-Vector3.UP*.025,Vector3(.735,.051,.735),BRASS)
	for i in 64:
		var x := (i%8-3.5)*.086
		var z := (floorf(i/8.)-3.5)*.086
		_part(CHESS+Vector3(x,.004,z),Vector3(.085,.009,.085),LIME if (floori(i/8.)+i)%2==0 else "43322b")
		if not i in [2,6,8,11,13,19,27,36,43,46,50,53,57,59,62]: continue
		var c := "fff2c7" if i<32 else "301f1a"
		var h := .092 if i in [2,59] else .053
		var p := CHESS+Vector3(x,.011,z)
		_part(p+Vector3.UP*(h*.5),Vector3(.025,h,.025),c,"round")
		_part(p+Vector3.UP*h,Vector3.ONE*.044,c,"pearl")
		_part(p+Vector3.UP*.01,Vector3(.05,.02,.05),c,"round")
	for i in 4:
		_part(CHESS+Vector3(.61,.03,.12*i-.27),Vector3.ONE*.117,"e58021","pearl")
	var light := OmniLight3D.new()
	add_child(light)
	light.position = CHESS+Vector3.UP*.96
	light.light_color = Color("ffd993")
	light.light_energy = 1.2
	light.omni_range = 3.7
