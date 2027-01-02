extends Control
## Keep the exchange itself clear. A small line above the mace
## closes at contact and turns gold when the guard will catch the blow.
const BOOK=preload("res://art/body.ttf")
const TYPE=preload("res://art/fell.ttf")
const GOLD:=Color("ffd492")
const PAPER:=Color("fff0d3")
var fight

func _process(_dt):
	visible=fight.g.mode=="play" and not fight.won and fight.g.veil<.1

func _center(text: String,font: Font,pt: int,ink: Color,at: Vector2):
	var pos:=at-Vector2(font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,pt).x*.5,0.)
	draw_string_outline(font,pos,text,HORIZONTAL_ALIGNMENT_LEFT,-1,pt,3,Color("150e14b4"))
	draw_string(font,pos,text,HORIZONTAL_ALIGNMENT_LEFT,-1,pt,ink)

func _draw():
	var h:=size.y
	var cx:=size.x*.5
	var g=fight.g
	draw_texture_rect(g.hud.top_shade,Rect2(0,0,size.x,143),false,Color(1.,1.,1.,.88))
	draw_texture_rect(g.hud.bottom_shade,Rect2(0,h-157,size.x,157),false,Color(1.,1.,1.,.82))
	if fight.flash>0.:
		draw_rect(Rect2(0,0,size.x,size.y),Color(.62,.055,.018,fight.flash*.34))
	var text:String=fight.notice if fight.notice_time>0. else ""
	for enemy in fight.foes:
		if enemy.phase!="wind" or not fight.resolve:continue
		var pt:Vector2=g.cam.unproject_position(enemy.person.position+Vector3.UP*2.22)
		var can_guard:bool=enemy.left<fight.GUARD
		var col:=GOLD if can_guard else PAPER
		var gap:float=enemy.left*54.
		for dir in [-1.,1.]:
			draw_line(pt+Vector2(dir*gap,0.),pt+Vector2(dir*(gap+17.),0.),col,2.5,true)
		_center("K",BOOK,20,col,pt+Vector2(0.,-7.))
		text="Parry now" if can_guard else ("Watch the blade" if fight.drill else "Watch the mace")
	if text:_center(text,TYPE,33,GOLD,Vector2(cx,h-79))
	if fight.resolve:
		_center("WASD   Move       J   Cut       K   Parry       Space   Sidestep",BOOK,23,PAPER,Vector2(cx,h-33))
		var goal:="Hold for relief    ·    %d / %d parries    or    drive both men back"%[fight.parries,fight.required]
		if fight.drill:goal="Parry as the blade falls, or sidestep and cut"
		if fight.intercept:goal="Parry the mace or sidestep and cut"
		_center(goal,BOOK,22,PAPER,Vector2(cx,48.))
		for i in 3:
			var p:=Vector2(cx+(i-1)*22.,72.)
			var diamond:=PackedVector2Array([p+Vector2(0,-7),p+Vector2(5,0),p+Vector2(0,7),p+Vector2(-5,0)])
			draw_colored_polygon(diamond,GOLD if i<fight.resolve else Color("5c3637"))
