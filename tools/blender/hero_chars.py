"""Per character: where the joints sit (template space: soles at 0, crown at 1.70 m, faces +Z, LEFT is +X), hand-checked on orthographic views, and what its clothes do. R side is mirrored from L unless given."""
CH = {
 'pizarro': dict(yaw=0, height=1.80,
    J=dict(hips=(0, .93, -.02), spine=(0, 1.05, -.015), chest=(0, 1.22, -.02), neck=(.005, 1.45, -.03), head=(.006, 1.535, -.018), upperArm=(.187, 1.372, -.045), foreArm=(.303, 1.11, -.06), hand=(.392, .922, .085), thigh=(.098, .89, -.02), shin=(.155, .475, -.015), foot=(.175, .074, -.095)),
    toe=(.245, .03, .12), tips=dict(th=(.438, .91, .192), ix=(.455, .82, .187), md=(.437, .795, .176), rg=(.42, .79, .16), pk=(.39, .80, .14)),
    skirt=dict(top=.985, lo=.80, hem=.745), plate=(1.0, 1.43)),
 'guard': dict(yaw=90, height=1.72,
    J=dict(hips=(0, .93, -.01), spine=(0, 1.04, -.005), chest=(0, 1.20, -.01), neck=(0, 1.425, -.02), head=(.002, 1.50, .005), upperArm=(.182, 1.345, -.03), foreArm=(.272, 1.085, -.035), hand=(.325, .862, .055), thigh=(.10, .89, -.01), shin=(.14, .47, -.02), foot=(.155, .074, -.06)),
    toe=(.205, .02, .11), tips=dict(th=(.405, .812, .16), ix=(.382, .733, .147), md=(.362, .717, .137), rg=(.34, .717, .125), pk=(.318, .73, .105)),
    skirt=dict(top=.96, lo=.72, hem=.53)),
}
