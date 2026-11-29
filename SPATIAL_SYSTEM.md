# Aenaos Spatial System v0.1

Status: agreed design specification; implementation and runtime validation pending.
First integration target: Vesper Courtyard, the graphics testbed for EMMA vs AENAOS.

## 1. Authority and scope
Architecture is authored and approved by the project owner. Playground furnishes and populates the approved space; it must not alter structural geometry, openings, levels or protected routes without explicit approval. This specification extends the reusable visual-engine rules to interiors; historical Veridian Plaza handoffs remain unchanged. Project-specific dimensions must not be copied between scenes.

## 2. Canonical spatial data
Use JSON, metres (1 unit = 1 m), Y up, X/Z horizontal. Define coordinate frames and rotations explicitly (radians for runtime transforms). Each building, room, wall, floor, ceiling, opening and support surface has a stable ID, transform, dimensions and geometric bounds. Define actual wall thickness and opening volumes, walkable surfaces, protected routes and required access points. Store approved architecture separately from generated furnishing instances. Missing dimensions must be reported, not invented or silently changed.

Each placed object records ID, asset reference, room ID, position, rotation, scale, transformed physical bounds, support surface ID and collision/placement properties. Use actual asset dimensions after transforms, including nested GLB transforms. Use oriented bounds or compound shapes where simple bounds are insufficient. Bounds are not inferred solely from mesh names.

## 3. Placement
Playground selects furniture, decorations, lighting and characters appropriate to each room. Validate candidate placements before committing them. Check full 3D occupancy, support contact, room containment, existing objects, openings, door swing where applicable, protected routes and required character locations. Floor, wall, ceiling and object-mounted supports are distinct. Intended contact with a support is allowed; unintended penetration and coplanar visible surfaces are not. Wall decorations use the actual wall plane and outward normal, with sufficient separation to avoid z-fighting. Reject invalid candidates and try another position or asset; report unplaceable items. Never remove structural geometry to fit furnishings.

## 4. Access and collision
Maintain a canonical spatial registry independent of rendering. Generate colliders and navigation obstacles from approved architecture and validated object occupancy. Use a configurable default clearance of 0.10 m measured from the character collider boundary to blocking surfaces, including walls and furniture. Do not apply this clearance universally between decorative objects. Account for character radius and height, actual door openings and overhead clearance. Avoid double inflation of colliders and navigation margins. Preserve existing project-specific protected corridors and larger clearance requirements. Validate connectivity between required access points after furnishing. If a route cannot be preserved, reject the placement and report the conflict. Do not hide or delete meshes to clear routes.

## 5. Characters
Validate player and NPC spawn positions, room transitions, saved positions and movement against the same spatial registry. Check full character volume and continuous swept movement, not only endpoints. Reject invalid spawn points; recover an invalid saved position to a reachable valid position on the appropriate level, or a validated fallback spawn. Never spawn inside walls or furnishings. NPC routes obey the same access constraints.

## 6. Rendering and transparency
Rendering, collision/navigation and camera-driven transparency are independent consumers of spatial data. Visibility changes must not modify colliders or navigation. Collision corrections must not hide, delete or reconstruct visible geometry. Preserve GLB meshes, material groups, transforms and asset appearance. Transparency is a reversible visual state, with isolated materials where needed, correct depth handling and restoration of original material properties. Preserve existing approved transparency behavior. Do not use blanket mesh-name or height-based hiding heuristics. Any necessary structural geometry correction requires separate approval.

## 7. Lifecycle and performance
Load approved architecture; register support surfaces and openings; validate furnishings; build static collision and navigation data; validate character locations; render. Cache static spatial calculations and rebuild affected data only when relevant geometry or placement changes. Dynamic actors update separately. Provide optional debug overlays for bounds, colliders, protected routes, support surfaces and rejected placements.

## 8. Migration and acceptance
Migrate Vesper Courtyard incrementally. First restore complete walls and furniture, then validate placement and access, then restore transparency and verify decorations. Preserve the approved layout and unrelated features. Test each stage before proceeding. Required checks:
- Table tops, legs and walls remain visible and intact.
- Wall decorations do not flicker or penetrate surfaces.
- Doors and required routes remain traversable.
- Player and NPC spawn, movement, transitions and recovery do not intersect obstacles.
- Character clearance is respected without blocking valid routes.
- Transparency activates and restores correctly without changing collision.
- Rejected placements do not mutate architecture or existing valid objects.
- Repeat checks across all rooms, including mobile performance.

Report changed files, rejected placements, unresolved architectural data and actual test results. Do not claim runtime success from static inspection alone.
