extends RefCounted

static func volume(anchor: Transform3D, center: Vector3, radii: Vector3) -> Transform3D:
	return anchor*Transform3D(Basis.from_scale(radii),center)

static func limb(a: Vector3,b: Vector3,radius: float) -> Transform3D:
	var axis := (b-a).normalized()
	if axis.is_zero_approx():
		axis = Vector3.BACK
	var up := Vector3.RIGHT if absf(axis.y)>.9 else Vector3.UP
	return Transform3D(Basis.looking_at(axis,up)*Basis.from_scale(Vector3(radius,radius,a.distance_to(b)*.5+radius*.55)),a.lerp(b,.5))
