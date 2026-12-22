# Folio Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `/books/{bookId}` document belongs exclusively to a single verified user identified by `ownerId == request.auth.uid`.
2. **Master Gate Relational Sync**: Every subcollection document (`world`, `characters`, `plot`, `scenes`, `references`) under `/books/{bookId}` must carry an immutable `ownerId` matching `request.auth.uid` and an immutable `bookId` matching the parent path parameter `bookId`, verified against the existing parent book document (`get(/databases/$(database)/documents/books/$(bookId)).data.ownerId == request.auth.uid`).
3. **Verified Identity**: All authenticated reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Creation Time**: `ownerId`, `bookId`, and `createdAt` can never be mutated on update.
5. **Server Timestamps**: `createdAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on creation and update.
6. **Bounded Fields & No Shadow Keys**: Every document enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)` on create, explicit `affectedKeys().hasOnly(...)` on update, strict string `.size()` limits, numeric bounds, enum allowlists, and `imageUrls.size() <= 8`.
7. **Safe List Queries**: Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` server-side so unscoped client queries are rejected.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Spoofed Owner on Book Create**: Authenticated user `alice` creates `/books/b1` with `ownerId: "bob"`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Book Create**: User injects `isAdmin: true` into `/books/b1`. -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` creates `/books/b1`. -> `PERMISSION_DENIED`.
4. **Path ID Poisoning**: User attempts `create` on `/books/../../evil` or 200-character book ID. -> `PERMISSION_DENIED`.
5. **Orphan Subcollection Write**: User creates `/books/nonexistent/world/w1` without an existing parent book owned by them. -> `PERMISSION_DENIED`.
6. **Cross-Book Injection**: User owns `bookA` and tries to create `/books/bookA/characters/c1` with `bookId: "bookB"`. -> `PERMISSION_DENIED`.
7. **Unscoped List Scraping**: User `bob` lists `/books` without `where('ownerId', '==', 'bob')` or tries reading `alice`'s books. -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: User updates `/books/b1` changing `ownerId` or `createdAt`. -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User creates `/books/b1` with a past/future `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: User updates `/books/b1` setting `title` to a 500-character string or invalid `status: "Published"`. -> `PERMISSION_DENIED`.
11. **Unbounded Array Bomb**: User writes a `WorldEntry` with 25 entries in `imageUrls` or a non-string element `imageUrls: [12345]`. -> `PERMISSION_DENIED`.
12. **Subcollection Cross-Owner Read**: Authenticated user `bob` calls `get` on `/books/aliceBook/scenes/s1`. -> `PERMISSION_DENIED`.
