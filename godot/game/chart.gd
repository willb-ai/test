extends RefCounted
## A pilot's coastal chart. Leave the unknown perimeter unlabelled until reached.
const ROUTE = [Vector2(0,0),Vector2(-.17,.43),Vector2(.04,.54),Vector2(.14,.60),Vector2(.1,.63),Vector2(.1,.63),Vector2(.64,1),Vector2(.75,1),Vector2(.32,.86)]
const NOTES = ["Isla del Gallo","Puná","Sierra","Baños","Caxamalca","Caxamalca","Vilcaconga","Cuzco","Los Reyes"]
static func draw_map(h,g):
	var s: Vector2=h.size
	var w=s.x
	var v=s.y
	var c=s*.5
	var base=Vector2(w*.426,v*.224)
	var u=v*.56
	var ink=Color("572e21")
	var ocean=Color("1d4248")
	var red=Color("8d2a1a")
	h.draw_rect(Rect2(Vector2.ZERO,s),ocean)
	var bank=PackedVector2Array()
	for p in [Vector2(-1.6,-.5),Vector2(-.28,-.28),Vector2(.08,-.16),Vector2(.07,0),Vector2(-.09,.19),Vector2(-.16,.32),Vector2(-.1,.4),Vector2(-.2,.47),Vector2(-.12,.54),Vector2(-.07,.68),Vector2(.32,.88),Vector2(.38,1.01),Vector2(.79,1.28),Vector2(2,2),Vector2(3,-1),Vector2(-1.6,-1)]:
		bank.append(base+p*u)
	var shore=PackedVector2Array()
	for i in range(1,13):
		for k in 28:
			shore.append(bank[i].lerp(bank[i+1],k/28.)+Vector2(sin(k*6.81+i)*2,0))
	shore.append_array(bank.slice(13))
	h.draw_colored_polygon(shore,Color("d8bc82"))
	h.draw_polyline(shore,Color("bf995d"),6,true)
	h.draw_polyline(shore,ink,1.5,true)
	var compass=Vector2(w*.181,v*.6)
	for a in 32:
		var axis=Vector2.from_angle(TAU*a/32.)
		h.draw_line(compass,compass+axis*w,Color(.82,.58,.31,.25),1,true)
		if a%2==0:
			var tip=compass+axis*(99 if a%8==0 else 68 if a%4==0 else 46)
			var side=axis.orthogonal()*9
			h.draw_colored_polygon([tip,compass+side,compass],Color("efca7c"))
			h.draw_colored_polygon([tip,compass-side,compass],Color("ae6133"))
	for r in [77.,82.,116.]: h.draw_arc(compass,r,0,TAU,80,Color("e2b570"),1.3,true)
	h.text(h.TYPE,"N",compass.x,compass.y-127,21,h.GOLD,1)
	h.text(h.FACE,"Mar del Sur",compass.x,compass.y+177,42,h.PAPER,1)
	var prev=base+Vector2(-.7,-.14)*u
	h.text(h.TYPE,"Panamá",prev.x-12,prev.y,25,h.PAPER,2)
	for i in g.index+1:
		if i==4 and g.index>=5: continue
		var p=base+ROUTE[i]*u
		h.draw_dashed_line(prev,p,red if i>1 else Color("efc97c"),2,9)
		h.draw_circle(p,7,red)
		h.draw_arc(p,11,0,TAU,36,h.GOLD,1.4,true)
		h.draw_string(h.TYPE,p+Vector2(15,-5),NOTES[i],HORIZONTAL_ALIGNMENT_LEFT,-1,22,ink)
		prev=p
	# Local sketch in Spanish bearings. True north is -Z and east is +X.
	var corner=Vector2(w*.70,v*.26)
	var panel=Vector2(w*.26,v*.51)
	h.draw_rect(Rect2(corner,panel),Color("f1d89f"))
	h.draw_rect(Rect2(corner+Vector2.ONE*6,panel-Vector2.ONE*12),ink,false,1.7)
	h.draw_string(h.FACE,corner+Vector2(22,49),"Derrotero",HORIZONTAL_ALIGNMENT_LEFT,-1,39,red)
	h.draw_string(h.BOOK,corner+Vector2(22,80),g.places[g.index],HORIZONTAL_ALIGNMENT_LEFT,-1,23,ink)
	var path: Array = g.trail.duplicate()
	path.append(Vector2(g.player.position.x,g.player.position.z))
	var marks=[]
	var road=[]
	var note=""
	if g.index==0:
		var stage=g.chapter.stage
		marks=[[Vector2(-10,16),"Camp"],[Vector2(-31,18),"Molina"]]
		if stage==0:
			if not g.chapter.rescued:marks.append([Vector2(-14,0),"Flag"])
			note="Molina is by the last fire."
		else:
			marks.append([Vector2(62,90),"Cross"])
			for pt in g.chapter.path:road.append(Vector2(pt.x,pt.z))
			note="Follow Ruiz to the cross."
			if stage in [2,3]:note="Sweep the bay with A and D."
			if stage>=4:
				marks.append([Vector2(5,3),"Tafur"])
				note="Return to the boat."
			if stage>=8:note="Cut the sand and cross the line."
			if stage>=12:note="Find Jarén, then the fire."
	elif g.index==4:
		marks=[[Vector2(-5,-12),"Candia"],[Vector2(0,32),"Gate"]]
		if g.chapter.stage<2:note="Stand behind the friar."
		elif g.chapter.stage==2:note="Candia is waiting for you."
		else:note="Reach the back of the litter."
	elif g.index==5:
		note="Walk left or right with A and D."
	var box=Rect2(path[0],Vector2.ONE)
	for mark in marks:box=box.expand(mark[0])
	for p in path: box=box.expand(p)
	box=box.grow(8)
	var k=minf((panel.x-134)/box.size.x,(panel.y-209)/box.size.y)
	var origin=corner+panel*.5+Vector2(0,12)-box.get_center()*k
	if g.index==0:
		var shore_y=origin.y
		h.draw_line(Vector2(corner.x+21,shore_y),Vector2(corner.x+panel.x-21,shore_y),ocean,1.6,true)
		for i in 3:h.draw_line(Vector2(corner.x+23+i*5,shore_y-i*4),Vector2(corner.x+panel.x-36-i*18,shore_y-i*4),Color(ocean,.4),1.,true)
		for i in range(1,road.size()):
			h.draw_dashed_line(origin+road[i-1]*k,origin+road[i]*k,Color(ink,.63),1.7,5.)
	if not note.is_empty():h.draw_string(h.BOOK,corner+Vector2(22,panel.y-48),note,HORIZONTAL_ALIGNMENT_LEFT,-1,21,red)
	prev=origin+path[0]*k
	for p in path:
		h.draw_line(prev,origin+p*k,red,2.5,true)
		prev=origin+p*k
	for mark in marks:
		var at=origin+mark[0]*k
		var inset=Vector2(6,16)
		if mark[1] in ["Molina","Flag"]:inset.x=-57
		if mark[1] in ["Tafur","Flag","Candia"]:inset.y=-12
		if mark[1]=="Cross" or at.x+64>corner.x+panel.x:inset.x=-51
		at.x=clampf(at.x,corner.x+22,corner.x+panel.x-22)
		inset.x=maxf(inset.x,corner.x+14-at.x)
		h.draw_circle(at,4,ink)
		h.draw_string(h.TYPE,at+inset,mark[1],HORIZONTAL_ALIGNMENT_LEFT,-1,18,ink)
	h.draw_circle(prev,5,red)
	h.draw_line(prev,prev+Vector2(sin(g.yaw),cos(g.yaw))*14,red,3,true)
	h.draw_string(h.BOOK,corner+Vector2(22,panel.y-22),"Your tracks    ·    N ↑",HORIZONTAL_ALIGNMENT_LEFT,-1,20,ink)
	h.draw_string(h.FACE,Vector2(w*.68,101),"Carta de la Mar del Sur",HORIZONTAL_ALIGNMENT_LEFT,-1,41,ink)
	for i in 2: h.draw_rect(Rect2(14+i*5,14+i*5,w-28-i*10,v-28-i*10),Color("b89552"),false,1.3)
