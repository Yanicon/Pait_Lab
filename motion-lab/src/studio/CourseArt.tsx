import { Badge } from '@astryxdesign/core/Badge';
import { ALL_LESSONS } from '../data/course';
import { TOPICS } from '../data/topics';

export function CourseFacts() {
  return (
    <div className="course-facts">
      <Badge label={`${TOPICS.length} тем · ${ALL_LESSONS.length} уроков`} />
      <Badge label="Практика в Figma" />
    </div>
  );
}

export function CourseArt() {
  return (
    <img className="editorial-art" src={import.meta.env.BASE_URL + 'editorial/kinetic-study.svg'}
      alt="Кинетическая композиция из трёх форм на координатной сетке"
      width="1600" height="850" fetchPriority="high" />
  );
}
