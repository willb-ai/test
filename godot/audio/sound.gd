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
