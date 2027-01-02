extends "res://sea/court.gd"

const COAST := -316.
const BIRD := Vector2(6.4,-339.)

func _ready():
	foundations(1532)
	field(Rect2i(-156,-464,312,180),_slope,beach_material())
	_strait()
	_city()
	_copse()
	finish()
	ridge(Vector2(-196,-185),1.32,248.,64.,47.,3)
	ridge(Vector2(217,-193),1.12,289.,105.,68.,21)
	ridge(Vector2(-113,-488),-.44,222.,63.,65.,131)
	ridge(Vector2(98,-516),.46,201.,85.,105.,63)
	ridge(Vector2(-85,-677),.21,414.,134.,192.,874)

func _slope(x: float,z: float) -> Vector4:
	var d := COAST-z
	var n := noise.get_noise_2d(x*.04,d*.04)
	var m := noise.get_noise_2d(x*.24,d*.17)
	var off := absf(x)
	var road := 1.-smoothstep(2.3,4.3,off)
	var rise := smoothstep(52.,143.,d)
	var edges := smoothstep(23.,90.,off)*smoothstep(1.,38.,d)
	var y := minf(d*.08,1.3)+smoothstep(13.,49.,d)*(.65+.19*n+.11*m)
	y += rise*(18.+(1.-road)*(.09*m+.71*n+8.*smoothstep(2.,24.,off)))
	y += edges*(3.+5.*n+2.1*m)
	var scrub := (.71+.33*n+.22*m)*smoothstep(5.,17.,d)*(1.-road)
	scrub *= .4+.6*smoothstep(12.,30.,off)
	return Vector4(y,scrub,clampf(.93+.11*n,.67,1.),.05+edges*.66)

func _stack(x: float,z: float,r: float):
	# Match the radius the pilot sees to the clearance tested by the boat.
	var rise := r*rand(.67,1.1)
	place("cliff_rock0",x,z,rand(-PI,PI),r*.218,ground(x,z)+rise*.61)
	for i in 7:
		var a := float(i)*TAU/7.
		var px := x+cos(a)*r*.55
		var pz := z+sin(a)*r*.55
		place("cliff_rock1",px,pz,a,r*rand(.072,.133),ground(px,pz)+r*rand(.28,.41))

func _strait():
	for r in preload("res://sea/sea.gd").REEFS:
		_stack(r.x,r.y,r.z)
	for s in [-1,1]:
		for i in 4:
			var x := float(s)*rand(74.,118.)
			_stack(x,rand(-279.,-71.),rand(11.,32.))

func _bird():
	# The only paint left on the seaward side. A stepped red shorebird.
	var p := Vector3(BIRD.x,ground(BIRD.x,-341.)+1.35,-339.46)
	brick(p-Vector3.UP*.96,4.75,2.89,.12,SHELL,.17)
	p.z += .074
	for i in 7:
		var v := float(i)
		for s in [-1,1]:
			var w := float(s)
			brick(p+Vector3((.26+v*.24)*w,.008+v*.109,0),.264,.68-v*.034,.061,IRON)
			brick(p+Vector3((.26+v*.24)*w,.51+v*.075,.022),.189,.062,.034,OCHRE)
	brick(p+Vector3(0,-.62,.014),.51,1.88,.082,IRON,.095)
	brick(p+Vector3(.22,.97,.036),.59,.14,.053,IRON)
	brick(p+Vector3(.04,1.12,.067),.068,.067,.023,SHELL)

func _city():
	wall(9.,-341.,11.8,6.32,3.,CLAY,true)
	wall(-9.,-341.,10.8,4.34,3.,CLAY,true)
	_bird()
	for side in [-1,1]:
		var s := float(side)
		for i in 9:
			var x := s*(15.+1.4*i)
			var h := rand(.47,2.81)
			wall(x,-341.,1.51,h,1.75,CLAY)
			for j in 3:
				var p := Vector3(x+rand(-.54,.54),ground(x,-341.)+h-.04,-341.+rand(-.55,.55))
				brick(p,rand(.32,.69),rand(.08,.32),.54,CLAY.darkened(.08),.067)
		for i in 5:
			var tx := s*rand(23.,39.)
			var tz := -352.-i*12.
			var w := rand(10.,17.)
			var h := rand(3.,7.)
			var y := ground(tx,tz)
			wall(tx,tz,w,h,9.,CLAY,true)
			brick(Vector3(tx,y+h,tz),w*.84,1.32,7.,CLAY,.28)
			if i%2==0:
				brick(Vector3(tx,y+h+1.32,tz),w*.69,1.93,4.3,CLAY,.22)
		for i in 34:
			var x := s*rand(3.8,23.)
			var z := rand(-348.,-332.)
			if absf(z+341.)<1.73: continue
			var p := Vector3(x,ground(x,z)-.08,z)
			var r := rand(.16,.61)
			brick(p,r,r*.64,r*.72,CLAY.darkened(rand(.0,.31)),r*.13)
			if r>.37: block(p,Vector3(r,r*.64,r*.72))
		# Two flanking compounds and the first bend in the paved road.
		wall(s*12.,-375.,17.4,rand(4.6,7.1),3.1,CLAY,true)
		wall(s*4.62,-379.,2.94,7.82,6.,IRON,true)
		for i in 26:
			var z := -382.-i*1.76
			var p := Vector3(s*2.77,ground(s*2.77,z)-.53,z)
			brick(p,.74,.89,1.76,CLAY,.04)
			block(p,Vector3(.74,.89,1.76))
	# Burnt lintels and the collapsed east block.
	wall(11.,-354.,15.,3.85,3.,CLAY,true)
	wall(5.8,-359.,2.18,2.2,7.,CLAY)
	wall(-17.2,-361.,2.25,5.2,14.,CLAY)
	wall(-8.6,-351.,5.71,1.16,1.51,ASH)
	wall(-7.,-350.94,1.8,2.44,1.36,ASH)
	for p in [Vector2(-6.9,-348.6),Vector2(7.8,-351.5),Vector2(13.,-364.),Vector2(-14.,-368.),Vector2(18.,-339.)]:
		bonfire(p.x,p.y,rand(.91,1.43))
		vapour(Vector3(p.x,ground(p.x,p.y),p.y),rand(6.,9.),rand(9.,16.),Color("4a3139"),.68)
		for i in 4:
			var x: float = p.x+rand(-1.31,1.31)
			var z: float = p.y+rand(-.96,.96)
			var at := Vector3(x,ground(x,z)-.13,z)
			brick(at,rand(.13,.31),rand(.17,.35),rand(.55,1.58),ASH)
	for p in [Vector2(4.1,-350.),Vector2(-5.,-355.4),Vector2(-13.3,-366.5)]:
		post(place("basket",p.x,p.y,.3,1.),.31,.42)
		post(place("sack",p.x+.59,p.y,.93,.8),.21,.52)

func _copse():
	var tufts: Array[Transform3D] = []
	for s in [-1,1]:
		for i in 54:
			var x := float(s)*rand(38.,145.)
			var z := rand(-430.,-328.)
			place("jungle_tree_far%d"%(i%2),x,z,rand(-PI,PI),rand(.51,1.15),1.6)
		for i in 15:
			var x := float(s)*rand(9.8,61.)
			var z := rand(-337.,-321.)
			var r := rand(.65,1.36)
			post(place("palm%d"%(i%3),x,z,rand(-PI,PI),r,.11),.25*r,6.*r)
		for i in 33:
			var x := float(s)*rand(37.,65.)
			var z := rand(-424.,-324.)
			var r := rand(.6,1.85)
			post(place("moss_rock%d"%(i%2),x,z,rand(-PI,PI),r,.28*r),.84*r,1.11*r)
		for i in 380:
			var x := float(s)*rand(5.,53.)
			var z := rand(-411.,-321.)
			tufts.append(tuft(x,z,rand(.38,1.14)))
		for i in 26:
			var x := float(s)*rand(12.,51.)
			var z := rand(-410.,-338.)
			place("bush%d"%(i%2),x,z,rand(-PI,PI),rand(.61,1.55),.13)
	blade_field(tufts)
