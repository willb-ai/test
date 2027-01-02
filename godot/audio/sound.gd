extends Node
var voices: Array[AudioStreamPlayer] = []
var pool: Dictionary = {}
var active = {}
var mute := false
var cursor := 0

func _ready():
	for i in 10:
		var p := AudioStreamPlayer.new()
		voices.append(p)
		add_child(p)

func stream(key: String, loop: bool):
	if key not in pool:
		var track = load("res://audio/"+key+".ogg")
		if track:
			track.loop = loop
			pool[key] = track
	return pool.get(key)

func mix(channel: String, key: String, db: float):
	var old = active.get(channel)
	if old and old.name == key:
		old.volume_db = db
		return
	if old:
		var fade = create_tween()
		fade.tween_property(old,"volume_db",-58.0,1.6)
		fade.tween_callback(old.queue_free)
		active.erase(channel)
	if key.is_empty() or key=="silence": return
	var p = AudioStreamPlayer.new()
	add_child(p)
	p.name = key
	active[channel]=p
	p.stream = stream(key,true)
	p.volume_db = -54
	p.play()
	create_tween().tween_property(p,"volume_db",db,1.85)

func effect(key: String, db := -7.0):
	var p = voices[cursor]
	cursor = (cursor+1) % voices.size()
	p.stream = stream(key,false)
	p.pitch_scale = randf_range(.91,1.09)
	p.volume_db = db
	p.play()

func quiet():
	mute = not mute
	AudioServer.set_bus_mute(0,mute)

var variation:={}
func step_sound(kind:String,db:float):
	var next=(int(variation.get(kind,0))+randi_range(1,2))%3
	variation[kind]=next
	effect(kind+str(next),db)

# Bootfalls follow the animated ankle, including on slopes and after jumps.
# Cooldown rejects a double strike when a blend brushes the ground twice.
var raised := [false, false]
var quiet_time := 0.
var next_kit := 0.
var contacts := 0

func _surface(g) -> String:
	var p:Vector3 = g.player.position
	match g.index:
		0:
			if p.z<4.7 and p.z<g.chapter.sea.runup_at(p.x)+.42:return "wash"
			if p.z<20.:return "dust"
			if absf(p.x-26.)<3. and absf(p.z-43.)<4.:return "wash"
			return "rush" if g.player.get_floor_normal().y>.93 else "shingle"
		1:return "wash" if p.z> -317. else "dust"
		2,6:
			if g.index==6 and p.z>10. and p.z<48.:return "rush"
			if g.chapter.ground_source.trail_distance(p.x,p.z)>1.83:return "rush"
			return "shingle" if g.index==2 and p.x>2. else "paving"
		3,4:return "dust"
		_:return "paving"

func _take(kind:String,count:int,db:float):
	var i:=(int(variation.get(kind,0))+randi_range(1,count-1))%count
	variation[kind]=i
	effect(kind+str(i),db)

func boots(g,dt:float,speed:float,landing:bool):
	quiet_time-=dt
	next_kit-=dt
	if not g.player.is_on_floor() or (speed<.45 and not landing):
		raised.fill(false)
		return
	var hit:=landing
	for i in 2:
		var pos:Vector3=g.hero.rig.to_global(g.hero._joint("footL" if i==0 else "footR"))
		var height:float=(pos-g.player.position).dot(g.player.get_floor_normal())
		if height>.168:
			raised[i]=true
		elif height<.134 and raised[i]:
			raised[i]=false
			hit=true
	if not hit or (not landing and quiet_time>0.):return
	quiet_time=.129
	contacts+=1
	var db:=lerpf(-20.,-14.,smoothstep(.8,8.,speed))+randf_range(-1.8,1.)
	_take(_surface(g),5,-10. if landing else db)
	if next_kit<=0. or landing:
		_take("harness",4,-21. if landing else db-10.)
		next_kit=randf_range(.34,.94)
