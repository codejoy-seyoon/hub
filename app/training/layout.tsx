import { isHubSite } from '@/lib/one/hub-site';
import TrainingHeading from '@/components/training/TrainingHeading';
import './course-colors.css';

export default function TrainingLayout({children}:{children:React.ReactNode}){
  return <div className="training-frame">{!isHubSite() && <TrainingHeading />}{children}</div>;
}
