extends "res://world/land.gd"
## Isla del Gallo. The strand runs east to west, rising inland toward the south.
const ROUTE := [Vector2(12,16),Vector2(20,30),Vector2(13,44),Vector2(23,58),Vector2(37,60),Vector2(52,72),Vector2(62,90)]
const BEACON := Vector2(65,88)
const SUMMIT := Vector2(62,90)
const SPRING := Vector2(30.5,44.)
const POOL_Y := 7.19
const CACHE := Vector2(26.,43.5)

static func spring_distance(p: Vector2) -> float:
	return p.distance_to(Geometry2D.get_closest_point_to_segment(p,ROUTE[1],ROUTE[4]))

var beach: ShaderMaterial

func _ready():
	begin_land(1527)
	beach = ShaderMaterial.new()
	beach.shader = preload("res://world/beach.gdshader")
	beach.set_shader_parameter("sand",preload("res://world/tex/sand_fine_c.webp"))
	beach.set_shader_parameter("damp",preload("res://world/tex/sand_wet_c.webp"))
	beach.set_shader_parameter("ripples",preload("res://world/tex/sand_n.jpg"))
	beach.set_shader_parameter("cliff",preload("res://world/tex/cliff_c.webp"))
	beach.set_shader_parameter("grass",preload("res://world/tex/grass_dry_c.webp"))
	beach.set_shader_parameter("leaf_litter",preload("res://world/tex/jungle_floor_c.webp"))
	beach.set_shader_parameter("pebbles",preload("res://world/tex/pebbles_c.webp"))
	field(Rect2i(-164,-84,328,250),_land,beach)
	_camp()
	_grove()
	_wrack()
	_ravine()
	vegetation()
	# Successively higher ridges flank the western light, leaving the sun clear.
	ridge(Vector2(-269,-110), 1.06, 196., 48., 36.,371, true)
	ridge(Vector2(-369,-115), 1.02, 308., 74., 80.,132, true)
	ridge(Vector2(-545,-228), 1.02, 447., 146., 185.,864, true)
	ridge(Vector2(318,-35), -1.3, 188., 110., 70.,812, false)
	ridge(Vector2(20,212), .0, 355., 86., 68.,83, false)

func shore(x: float) -> float:
	return -65.*smoothstep(75.,115.,absf(x))

func path_dist(p: Vector2) -> float:
	var d := 8000.
	for i in range(1,ROUTE.size()):
		var dest := Geometry2D.get_closest_point_to_segment(p,ROUTE[i-1],ROUTE[i])
		d = minf(d, p.distance_squared_to(dest))
	return minf(sqrt(d),spring_distance(p))

func _land(x:float,z:float) -> Vector4:
	var d := z-shore(x)
	if d < 0.: return Vector4(d*.08,0.,1.,0.)
	var p := Vector2(x,z)
	var head := smoothstep(74.,120.,absf(x))
	var elev := smoothstep(19.,96.,z)
	var base := minf(1.72,d*.08)+elev*22.28
	var hill := smoothstep(15.,65.,d)
	var n := noise.get_noise_2d(x*.022,z*.022)
	var small := noise.get_noise_2d(x*.12,z*.12)
	var track := path_dist(p) if x>4 and x<74 and z>15 and z<104 else 40.
	var lookout := 1.-smoothstep(7.,19.,p.distance_to(SUMMIT))
	var cliff := head*smoothstep(1.,25.,d)
	var delta := (n*13.0+small*2.9)*hill
	var land := base+cliff*(22.+n*32.)+delta*smoothstep(2.3,12.,track)
	land += .095*small*smoothstep(5.,17.,d)
	land = lerpf(land,24.+small*.15,lookout)
	land = lerpf(land,-8.,smoothstep(139.,161.,absf(x)))
	var jungle := smoothstep(19.,35.,d+small*4.)*(1.-lookout)
	var cover := smoothstep(19.,26.,d+n*6.+small*3.)*smoothstep(.95,2.65,track+small*.72)
	var exposure := 1.-.2*jungle+.12*small
	# A level basalt shelf carries a spring across the shorter of two trails.
	if x>13. and x<48. and z>31. and z<57.:
		var r := ((p-SPRING)*Vector2(.78,1.15)).length()
		var shore_y := POOL_Y+.145-.455*(1.-smoothstep(1.48,3.11,r+small*.32))
		land = lerpf(land,shore_y,1.-smoothstep(3.52,12.46,r))
		# Keep the upper bank walkable. The natural shelf has a steep lip
		# around z=52 where the two terrain profiles meet.
		if z>46. and z<57.:
			var grade := 7.34+.534*(z-46.)
			land = lerpf(land,grade,(1.-smoothstep(1.68,4.5,spring_distance(p)))*smoothstep(46.,49.,z)*(1.-smoothstep(54.,57.,z)))
		cover *= smoothstep(2.6,4.8,r)
		exposure *= .47+.53*smoothstep(.34,3.54,r)
	# Ground scorching and soft occlusion beneath the encampment.
	if x < -5 and x > -38 and z>11 and z<25:
		for point in [Vector2(-10,16),Vector2(-29,16)]:
			exposure -= .81*(1.-smoothstep(.35,1.55,p.distance_to(point)))
		for point in [Vector2(-32,20),Vector2(-25,20),Vector2(-18,19)]:
			exposure -= .49*(1.-smoothstep(.82,3.0,p.distance_to(point)))
	return Vector4(land,cover,clampf(exposure,.17,1.),jungle)

func _camp():
	for hut in [Vector3(-32,PI-.12,20),Vector3(-25,PI+.05,20),Vector3(-18,PI-.02,19)]:
		var at := place("shelter",hut.x,hut.z,hut.y,1.,.05)
		var turn := Basis(Vector3.UP,hut.y)
		for side in [-1.,1.]:
			post(at+turn*Vector3(1.5*side,0,1.2),.105,1.94)
		block(at+turn*Vector3(0,0,-.60),Vector3(3.,1.34,1.3),hut.y)
	bonfire(-10,16,1.18)
	bonfire(-29,16,.82,true)
	for obj in [["crate",-20.9,18.4,.15,.52,.8],["sack",-20.3,18.,-.35,.22,.56],
			["barrel",-14.,18.5,.55,.32,.84],["barrel",-14.65,18.93,-.87,.32,.85],
			["basket",-27.7,18.1,.04,.29,.34],["sack",-28.05,18.8,1.,.26,.6],
			["basket",-21.0,17.5,.54,.28,.31],["coil",-14.28,17.46,1.25,.27,.21]]:
		post(place(obj[0],obj[1],obj[2],obj[3]),obj[4],obj[5])
	block(place("rack",-4.,19.,-.6),Vector3(2.35,1.8,.51),-.6)
	for i in 7:
		post(place("grave",-41.-i*1.9,18.+rand(-.5,.5),rand(-.25,.25),rand(.8,1.2),.09),.25,.95)
	post(place("shrine",65.,88.,1.05,1.,.1),.49,5.74)

func _grove():
	# Leave a long corridor of lower vegetation toward the sinking sun.
	# Tall trees frame the route, with the highest canopy in the ravines.
	for i in 360:
		var x := rand(-129.,130.)
		var z := rand(24.,135.)
		var p := Vector2(x,z)
		if p.distance_to(SPRING)<10. or path_dist(p)<6. or _view(p) or p.distance_to(SUMMIT)<19.: continue
		var r := rand(.69,1.24)
		if i%4 == 0:
			post(place("jungle_thicket"+str(i%7%2),x,z,rand(-PI,PI),r,.2),1.0*r,3.4*r)
		else:
			var close := path_dist(p)<13. or z<40.
			var tree := "jungle_tree"+str(i%3) if close else "jungle_tree_far"+str(i%2)
			post(place(tree,x,z,rand(-PI,PI),r,.38),.6*r,7.*r)
	for i in 84:
		var x := rand(-92.,93.)
		var z := rand(23.,35.) if absf(x)<60. else rand(13.,35.)
		if path_dist(Vector2(x,z))<3.6 or _view(Vector2(x,z)): continue
		var r := rand(.79,1.4)
		post(place("palm"+str(i%3),x,z,rand(-PI,PI),r,.12),.24*r,6.*r)
	for i in 1120:
		var p := Vector2(rand(-85.,105.),rand(22.,108.))
		if i<680:
			var start := rng.randi_range(0,ROUTE.size()-2)
			p = ROUTE[start].lerp(ROUTE[start+1],rand(.0,1.))+Vector2.from_angle(rand(-PI,PI))*rand(1.9,8.)
		var d := path_dist(p)
		if p.distance_to(SPRING)<5.56 or d<1.9 or p.y<22. or p.distance_to(SUMMIT)<10.: continue
		var species := "fern_bush"
		if d>3. and i%5 == 0: species="heliconia"
		elif d>4. and i%3 == 1: species="bush"
		place(species+str(i%2),p.x,p.y,rand(-PI,PI),rand(.5,1.18),.11)
	var blades: Array[Transform3D] = []
	for i in 4450:
		var p := Vector2(rand(-50.,75.),rand(20.,45.))
		if i<3200: p=SUMMIT+Vector2.from_angle(rand(-PI,PI))*sqrt(rand(0.,1.))*12.
		if path_dist(p)<1.55 or p.distance_to(SUMMIT)<2.3:continue
		var r := rand(.25,.79)*(.78+.42*noise.get_noise_2d(p.x*.56,p.y*.56))
		blades.append(tuft(p.x,p.y,r))
	blade_field(blades)
	# Old lava outcrops and the eroded rock towers at each end of the cove.
	for side in [-1.,1.]:
		for i in 17:
			var x: float = side*rand(79.,118.)
			var z := shore(x)+rand(5.,19.)
			var r := rand(.79,2.35)
			post(place("cliff_rock"+str(i%2),x,z,rand(-PI,PI),r,.45*r),2.7*r,4.8*r)
	for i in 180:
		var x := rand(-82.,102.)
		var z := rand(27.,117.)
		var p := Vector2(x,z)
		if p.distance_to(SPRING)<8. or path_dist(p)<4. or p.distance_to(SUMMIT)<9.:continue
		var r := rand(.58,1.86)
		post(place("moss_rock"+str(i%2),x,z,rand(-PI,PI),r,.23*r),.89*r,1.06*r)
	for i in 144:
		var x := rand(-78.,78.)
		var z := rand(1.,22.)
		if absf(x)<49.:continue
		var r := rand(.3,2.1)
		post(place("rock"+str(i%2),x,z,rand(-PI,PI),r,.09*r),.4*r,.41*r)
	for b in [Vector3(-41,.09,9),Vector3(-52,.27,11),Vector3(-68,-.23,4),Vector3(33,.2,7),Vector3(42,-.53,14)]:
		block(place("log0",b.x,b.z,b.y,1.,.05),Vector3(3.6,.53,.48),b.y)

func _view(p:Vector2) -> bool:
	var q := p-SUMMIT
	# The view across the water to the west and to the approaching sail.
	return q.x < 5. and q.y < 5. and (absf(q.x*.575-q.y)<20. or absf(q.x)<18.)

func _ravine():
	# The lip, two outcrops and two standing stones frame the spring from
	# either direction. The cut between them remains wide enough to sprint.
	for o in [Vector3(38.1,1.21,43.8),Vector3(35.,.84,40.4),Vector3(39.,.92,48.4),
			Vector3(23.,.64,47.),Vector3(30.,.46,36.)]:
		var anchor: float = ground(o.x,o.z)-o.y*.84
		if o.x>34.:anchor=5.5
		var p := place("cliff_rock1",o.x,o.z,.14,o.y,ground(o.x,o.z)-anchor)
		post(p,2.54*o.y,5.9*o.y)
	for lip in [Vector3(35.62,11.84,43.52),Vector3(35.68,11.98,44.67)]:
		place("moss_rock1",lip.x,lip.z,1.06,1.31,ground(lip.x,lip.z)-lip.y)
	for i in 30:
		var a := TAU*i/30.
		var pt := SPRING+Vector2(cos(a)*4.3,sin(a)*2.89)
		if spring_distance(pt)<1.9 or pt.distance_to(CACHE)<2.25:continue
		var s := rand(.37,1.04)
		post(place("moss_rock"+str(i%2),pt.x,pt.y,a,s,.24),.86*s,.87*s)
	for i in 57:
		var a := TAU*i/57.
		var pt := SPRING+Vector2(cos(a)*rand(4.7,8.5),sin(a)*rand(3.45,6.22))
		if spring_distance(pt)<2.1 or pt.distance_to(CACHE)<1.8:continue
		place(("heliconia" if i%3 else "fern_bush")+str(i%2),pt.x,pt.y,a,rand(.68,1.26),.08)
	for b in [Vector2(24.1,31.4),Vector2(20.,34.6),Vector2(32.9,57.4),Vector2(36.4,54.)]:
		var low := place("moss_rock0",b.x,b.y,rand(0.,TAU),.72,.22)
		post(low,.56,.61)
		place("rock1",b.x,b.y,.18,.8,-.39)
		place("rock0",b.x,b.y,.63,.54,-.71)
	post(place("grave",23.66,43.86,-.34,1.39,.035),.27,1.28)
	post(place("crate",24.69,42.33,.3,1.,.08),.5,.8)
	place("coil",25.36,42.22,.4,.9)

func _wrack():
	# A stone jam at the water's edge catches the staff. Place after the
	# grove so set dressing never changes the route through the inland trees.
	var p:=place("rock1",-14.64,.50,.2,1.03,.019)
	post(p,.39,.53)
	for tuft in [Vector3(-14.98,.59,.26),Vector3(-14.37,.36,.80),Vector3(-15.35,.42,-.02),Vector3(-16.16,.55,-.72),Vector3(-16.48,.89,-1.18)]:
		place("rock0",tuft.x,tuft.z,rand(-PI,PI),tuft.y,.12*tuft.y)
	# Distinct deposits of shingle follow the irregular high-water mark.
	for i in 73:
		var x:=rand(-73.,73.)
		var z:=3.92+.42*sin(.8*x)+rand(-.22,.22)
		for j in rng.randi_range(4,17):
			var r:=rand(.029,.16)
			place("rock"+str(j%2),x+rand(-.83,.83),z+rand(-.40,.40),rand(-PI,PI),r,.27*r)
