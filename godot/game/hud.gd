extends Control
const LOGO=preload("res://art/logo.ttf")
const SMALL=preload("res://art/smallcaps.ttf")
const MENU=preload("res://art/menu.ttf")
const FACE = preload("res://art/display.ttf")
const TYPE = preload("res://art/fell.ttf")
const BOOK = preload("res://art/body.ttf")
const INK = Color("261623")
const PAPER = Color("fff0cd")
const GOLD = Color("ecc078")
const ATLAS = preload("res://game/chart.gd")
const BEARING = preload("res://game/bearing.gd")
var g
var buttons := []
var top_shade := GradientTexture2D.new()
var bottom_shade := GradientTexture2D.new()
var side_shade := GradientTexture2D.new()
var focus := 0
var last_mode := ""

func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	for t in [top_shade,bottom_shade,side_shade]:
		t.gradient=Gradient.new()
		t.gradient.colors=PackedColorArray([Color("100a16f5"),Color("100a1694"),Color("100a1600")])
		t.gradient.offsets=PackedFloat32Array([0.0,.38,1.0])
		t.width=256
		t.height=256
		t.fill_from = Vector2(0,1) if t==bottom_shade else Vector2.ZERO
		t.fill_to = Vector2.RIGHT if t==side_shade else (Vector2.ZERO if t==bottom_shade else Vector2.DOWN)
		if t==bottom_shade: t.fill_to=Vector2.ZERO

func text(font,word: String,x: float,y: float,px: int,ink: Color=PAPER,align:=0):
	var span = font.get_string_size(word,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	var at = Vector2(x-align*span*.5,y)
	draw_string(font,at+Vector2(1,2),word,HORIZONTAL_ALIGNMENT_LEFT,-1,px,Color(0,0,0,ink.a*.6))
	draw_string(font,at,word,HORIZONTAL_ALIGNMENT_LEFT,-1,px,ink)
	return span

func para(word: String,y: float,w: float,px:=28):
	var lines = BOOK.get_multiline_string_size(word,HORIZONTAL_ALIGNMENT_CENTER,w,px)
	var p=Vector2((size.x-w)*.5,y-lines.y+px)
	draw_multiline_string(BOOK,p+Vector2(1,2),word,HORIZONTAL_ALIGNMENT_CENTER,w,px,-1,Color.BLACK)
	draw_multiline_string(BOOK,p,word,HORIZONTAL_ALIGNMENT_CENTER,w,px,-1,Color.WHITE)

func btn(label: String,x: float,y: float,id,px:=29):
	var span=BOOK.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	var box=Rect2(x-12,y-px-8,span+24,px+24)
	var hot=buttons.size()==focus
	buttons.append([box,id])
	text(BOOK,label,x,y,px,GOLD if hot else Color("fff5d7"))
	if hot:
		draw_line(Vector2(x,y+9),Vector2(x+span,y+9),GOLD,2.5,true)
	return span+53

func action():
	if focus>=0 and focus<buttons.size(): g.activate(buttons[focus][1])
func mouse(at: Vector2,click: bool):
	for i in buttons.size():
		if buttons[i][0].has_point(at):
			focus=i
			if click: action()
			break
func move_focus(step):
	if not buttons.is_empty(): focus=posmod(focus+step,buttons.size())

func _process(_dt): queue_redraw()
func _draw():
	if not g: return
	buttons.clear()
	var w=size.x
	var h=size.y
	var cx=w*.5
	var mode=g.mode
	if mode!=last_mode:
		focus=0
		last_mode=mode
	if mode=="title":
		var x=w*.0505
		var px=mini(int(h*.303),int(w*.33))
		var y=h*.252
		var start=x
		for i in 3:
			var digit="168"[i]
			var alpha=smoothstep(.08+i*.13,.68+i*.13,g.clock)
			var tint=Color("fff6de")
			tint.a=alpha
			draw_string(LOGO,Vector2(start,y+(1.-alpha)*px*.05),digit,HORIZONTAL_ALIGNMENT_LEFT,-1,px,tint)
			start+=LOGO.get_string_size(digit,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x-px*.015
		draw_string(SMALL,Vector2(x,h*.338),"God, Gold & Glory",HORIZONTAL_ALIGNMENT_LEFT,-1,int(px*.165),Color(Color("ffd48a"),smoothstep(.56,1.23,g.clock)))
		var row=x
		var col=h*.933
		var nav=[["Begin","begin"],["Chapters","chapters"],["The Codex","codex"],["Settings","settings"],["Controls","help"],["Credits","credits"]]
		if g.saved>=0:nav.push_front(["Continue","continue"])
		var fs=mini(int(h*.0255),int(w*.021))
		for pair in nav:
			var span=MENU.get_string_size(pair[0],HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x
			var hot=focus==buttons.size()
			buttons.append([Rect2(row-11,col-fs-11,span+22,fs+26),pair[1]])
			draw_string(MENU,Vector2(row,col),pair[0],HORIZONTAL_ALIGNMENT_LEFT,-1,fs,Color.WHITE if hot else Color("fff6e4d1"))
			if hot:draw_line(Vector2(row,col+fs*.53),Vector2(row+span,col+fs*.53),Color("ffc86a"),2,true)
			row+=span+minf(.033*w,.055*h)
	elif mode in ["settings","credits","codex"]:
		draw_rect(Rect2(0,0,w,h),Color("100a14df"))
		var x=w*.115
		if mode=="settings":
			text(FACE,"Settings",x,158,72)
			btn("Sound     " + ("Off" if g.score.mute else "On"),x,246,"sound")
			btn("Shadows     " + ("On" if g.sky.sun.shadow_enabled else "Off"),x,310,"shadows")
			btn("Film lighting     " + ("On" if g.contrast else "Off"),x,374,"contrast")
			btn("Rendering     " + ["Economy","Adaptive","High"][g.quality],x,438,"quality")
		elif mode=="credits":
			text(FACE,"God, Gold & Glory",x,163,72)
			for i in 6:
				text(BOOK,["168    ·    An expedition in nine chapters","Built in Godot Engine    ·    godotengine.org/license","Lettering    ·    Grenze Gotisch, Alegreya Sans, IM Fell DW Pica","Original score    ·    Vihuela, wind, bells and drum","Accounts    ·    Francisco de Xerez, Pedro Pizarro,","Pedro Cieza de León and Inca Garcilaso de la Vega"][i],x,248+i*53,28)
		else:
			text(FACE,"The Codex",x,118,66)
			var pages=["Gallo     ·     Off the coast of present-day Colombia. The expedition waits here for supplies.","Balsa     ·     A sailing raft of light logs, steered by boards lowered between them.","Chasqui     ·     A runner who carried messages in relays along the Andean roads.","Baños     ·     Hot springs east of the town, where the Inca keeps his camp.","Sapa Inca     ·     The sovereign. His litter keeps his feet from touching the earth.","Marca     ·     The line on a wall, a measure of a king’s liberty.","Vilcaconga     ·     A high pass on the northern approach to Cuzco.","Qorikancha     ·     The enclosure of gold, sacred to the Sun.","Los Reyes     ·     The Spanish name for the new city in the Rímac valley."]
			for i in range(g.furthest+1):text(BOOK,pages[i],x,192+i*53,25)
		btn("Back",x,h-66,"back")
	elif mode=="map":
		ATLAS.draw_map(self,g)
		draw_rect(Rect2(w-179,h-92,116,54),Color("2a1814ee"))
		btn("Return",w-163,h-56,"back")
	elif mode in ["pause","help","chapters","end"]:
		draw_rect(Rect2(0,0,w,h),Color("100a14c9"))
		var x=w*.12
		if mode=="help":
			text(FACE,"Controls",x,158,72)
			for i in 9:
				text(TYPE,["W A S D","Mouse   /   arrows","E   /   click","Shift","Space","J   /   left click","K   /   right click","M","Esc"][i],x,224+44*i,27,GOLD)
				text(BOOK,["Move / steer","Look around","Act · speak · advance","Run","Jump · sidestep in combat","Cut in combat","Parry in combat","Pilot’s chart","Pause · return"][i],x+265,224+44*i,26)
			btn("Back",x,h-90,"back")
		elif mode=="chapters":
			text(FACE,"Chapters",x,110,66)
			for i in range(g.furthest+1):
				btn(g.places[i],x,175+i*56,i)
			btn("Back",x,h-66,"back")
		elif mode=="end":
			text(FACE,"168",cx,h*.43,170,PAPER,1)
			text(TYPE,"God, Gold & Glory",cx,h*.55,37,GOLD,1)
			btn("Return to title",cx-84,h*.78,"title")
		else:
			text(FACE,g.places[g.index],x,174,66)
			for i in 7:
				btn(["Resume","Pilot’s chart","Controls","Restart chapter","Sound off" if g.score.mute else "Sound on","Shadows  ·  " + ("On" if g.sky.sun.shadow_enabled else "Off"),"Title screen"][i],x,256+i*60,["resume","map","help","restart","sound","shadows","title"][i])
	elif mode=="choice":
		draw_texture_rect(bottom_shade,Rect2(0,h*.15,w,h*.85),false)
		var yy=h-88-g.answers.size()*61
		if g.portrait.name:
			text(FACE,g.portrait.name,w*.1,yy-51,37,GOLD)
		var size_pt=mini(37,floori(37.*w*.81/maxf(1.,TYPE.get_string_size(g.question,HORIZONTAL_ALIGNMENT_LEFT,-1,37).x)))
		text(TYPE,g.question,w*.1,yy,size_pt,PAPER)
		for i in g.answers.size():
			btn(str(i+1)+"     "+g.answers[i],w*.1,yy+70+i*61,i)
	elif mode in ["play","talk"]:
		if mode=="play" and g.index==0: BEARING.draw(self,g)
		if g.note_time>0:
			var c=Color(PAPER,minf(1,g.note_time*1.6))
			draw_texture_rect(top_shade,Rect2(0,0,w,181),false,Color(1,1,1,.65*c.a))
			text(FACE,g.card,cx,71,48,c,1)
			text(TYPE,g.subtitle,cx,110,24,c,1)
		if not g.words.is_empty():
			draw_texture_rect(bottom_shade,Rect2(0,h-242,w,242),false)
			if g.by: text(FACE,g.by,cx,h-123,34,GOLD,1)
			para(g.words,h-41,minf(950,w*.77))
			if mode=="talk": text(BOOK,"E   ›",w*.91,h-54,24,GOLD)
		if mode=="play" and g.action_text:
			var s=BOOK.get_string_size(g.action_text,HORIZONTAL_ALIGNMENT_LEFT,-1,25).x
			var y=h-(202 if g.words else 79)
			var x=cx-s*.5-21
			draw_rect(Rect2(x-14,y-33,s+78,47),Color("130c13cb"))
			draw_rect(Rect2(x,y-24,29,29),PAPER)
			draw_string(BOOK,Vector2(x+14.5-BOOK.get_string_size(g.action_key,HORIZONTAL_ALIGNMENT_LEFT,-1,21).x*.5,y-2),g.action_key,HORIZONTAL_ALIGNMENT_LEFT,-1,21,INK)
			text(BOOK,g.action_text,x+43,y,25)
	if g.veil>0: draw_rect(Rect2(0,0,w,h),Color(.019,.009,.018,g.veil))
