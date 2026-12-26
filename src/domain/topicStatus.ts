import type { Topic, TopicStatus } from '../db/types';

export const topicStatusRank: Record<TopicStatus, number> = {
  'nao-iniciado': 0,
  'em-andamento': 1,
  concluido: 2,
  dominado: 3,
};

export function deriveParentTopicStatuses(topics: Topic[]): Topic[] {
  const minimumByParent = new Map<string, TopicStatus>();
  const startedParents = new Set<string>();
  for (const topic of topics) {
    if (!topic.parentTopicId) continue;
    if (topic.status !== 'nao-iniciado') startedParents.add(topic.parentTopicId);
    const minimum = minimumByParent.get(topic.parentTopicId);
    if (minimum === undefined || topicStatusRank[topic.status] < topicStatusRank[minimum]) {
      minimumByParent.set(topic.parentTopicId, topic.status);
    }
  }

  const derived = topics.map((topic) => {
    const minimum = minimumByParent.get(topic.id);
    const status = minimum === 'nao-iniciado' && startedParents.has(topic.id) ? 'em-andamento' : minimum;
    return status === undefined || status === topic.status ? topic : { ...topic, status };
  });
  return derived.some((topic, index) => topic !== topics[index]) ? derived : topics;
}
