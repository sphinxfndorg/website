import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, where, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const projectId = 'demo-sphinx-rules';
const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
const testEnv = await initializeTestEnvironment({ projectId, firestore: { rules } });
try {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'posts/published'), { status: 'published', title: 'Public' });
    await setDoc(doc(ctx.firestore(), 'posts/draft'), { status: 'draft', title: 'Private' });
    await setDoc(doc(ctx.firestore(), 'admins/editor'), { email: 'editor@example.test' });
  });
  const anonymousDb = testEnv.unauthenticatedContext().firestore();
  const verifiedAdminDb = testEnv.authenticatedContext('editor', { email: 'editor@example.test', email_verified: true }).firestore();
  await assertSucceeds(getDoc(doc(anonymousDb, 'posts/published')));
  await assertFails(getDoc(doc(anonymousDb, 'posts/draft')));
  await assertSucceeds(getDocs(query(collection(anonymousDb, 'posts'), where('status', '==', 'published'))));
  await assertFails(getDocs(collection(anonymousDb, 'posts')));
  await assertFails(getDoc(doc(anonymousDb, 'admins/editor')));
  await assertFails(setDoc(doc(verifiedAdminDb, 'posts/new'), { status: 'published' }));
  await assertFails(updateDoc(doc(verifiedAdminDb, 'posts/published'), { title: 'Changed' }));
  await assertFails(deleteDoc(doc(verifiedAdminDb, 'posts/published')));
  console.log('Firestore rules tests passed: published read allowed; draft/admin reads and all writes denied.');
} finally {
  await testEnv.cleanup();
}
