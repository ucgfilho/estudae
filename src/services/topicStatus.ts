import { db } from '../db/db';
import type { Topic } from '../db/types';
import { isTopicCompleted } from '../domain/topicCompletion';
import { deriveParentTopicStatuses } from '../domain/topicStatus';

function rememberCompletionChoice(topic: Topic, previous?: Topic): Topic {
  if (isTopicCompleted(topic.status)) {
    delete topic.completionReuseDisabled;
  } else if (previous && isTopicCompleted(previous.status)) {
    topic.completionReuseDisabled = true;
  }
  return topic;
}

export async function saveTopicWithStatus(topic: Topic): Promise<void> {
  const changes = [rememberCompletionChoice({ ...topic }, db.topics.getSync(topic.id))];

  if (!topic.parentTopicId) {
    for (const child of db.topics.toArraySync()) {
      if (child.parentTopicId === topic.id && child.status !== topic.status) {
        changes.push(rememberCompletionChoice({ ...child, status: topic.status, updatedAt: topic.updatedAt }, child));
      }
    }
  }

  await saveTopicsWithDerivedStatuses(changes, topic.updatedAt);
}

export async function saveTopicsWithDerivedStatuses(changes: readonly Topic[], updatedAt: string): Promise<void> {
  const topics = new Map(db.topics.toArraySync().map((topic) => [topic.id, topic]));
  const updates = new Map(changes.map((topic) => [topic.id, topic]));
  for (const topic of changes) topics.set(topic.id, topic);

  for (const topic of deriveParentTopicStatuses([...topics.values()])) {
    const previous = topics.get(topic.id);
    if (previous !== topic) {
      updates.set(topic.id, rememberCompletionChoice({ ...topic, updatedAt }, previous));
    }
  }
  await db.topics.bulkPut([...updates.values()]);
}
