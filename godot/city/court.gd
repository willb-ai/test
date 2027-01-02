extends "res://world/land.gd"
## The same valley and horizon on both sides of the captivity.
var city=preload("res://city/andes.gd").new()
func _ready():
	begin_land(1532)
	add_child(city)
	ridge(Vector2(-162,-20),1.49,204.,47.,42.,43)
	ridge(Vector2(178,56),-1.34,242.,58.,56.,19)
	ridge(Vector2(-151,280),-.24,180.,60.,74.,15)
	ridge(Vector2(267,390),.23,236.,75.,86.,75)
	ridge(Vector2(23,-254),0.,284.,68.,85.,10)
func ground(_x:float,_z:float)->float: return 0.
func plaza():
	city.pave(Vector3.ZERO,66,86)
	for s in [-1.,1.]:
		city.hall(Vector3(s*26,0,0),36,9,-s*PI*.5,true)
		for z in [-29,29]:
			city.house(Vector3(s*26.,0,z),18,9,-s*PI*.5)
			city.hall(Vector3(s*13,0,z*1.105),20,10,PI if z>0 else 0.)
		city.wall(Vector3(s*29,0,0),79,2.9,.8,PI*.5)
		city.wall(Vector3(s*14.5,0,-37),30,3.5)
		city.wall(Vector3(s*16.,0,37),28,3.5)
		for z in [-23,-10,9,23]:
			bonfire(s*19,z,.76)
		for z in [-16.,16.]:
			place("barrel",s*20.,z)
			post(Vector3(s*20,0,z),.45,1.2)
	city.gate(Vector3(0,0,32),10.,7.)
	block(Vector3(0,0,39),Vector3(9,3,1))
	city.finish()
	vegetation()

func chamber():
	add_child(preload("res://city/window.gd").new())
	city.pave(Vector3.ZERO,48,56)
	# The near wall is cut away. Actors traverse the visible stage and the
	# listener sees the range through three steeply battered embrasures.
	city.wall(Vector3(0,0,-5),21,1.16,.9)
	city.wall(Vector3(0,6.05,-5),21,2.,1.1)
	for x in [-9.,-3.,3.,9.]:
		city.wall(Vector3(x,0,-5.),3.,6.09,1.15)
		city.terrace(Vector3(x,5.35,-5),3.48,1.48,.55)
		city.terrace(Vector3(x,0,-5),3.24,1.28,.6)
	for s in [-1.,1.]:
		city.wall(Vector3(s*10,0,1),13,7.,1.,PI*.5)
		city.wall(Vector3(s*7.3,0,5.),1.48,7.4,1.8)
		city.terrace(Vector3(s*7.3,0,5.),1.95,2.1,.67)
		city.terrace(Vector3(s*7.3,5.8,5.),1.82,2.,.6)
		bonfire(s*7.2,-2.,.86)
		bonfire(s*5.1,4.8,.48)
	city.finish()
	vegetation()
