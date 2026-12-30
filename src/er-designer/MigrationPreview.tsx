import SQLPreview from './SQLPreview'

export default function MigrationPreview({ name, sql, close }: { name: string, sql: string, close: () => void }) {
  return <SQLPreview name={name + '_migration'} sql={sql} close={close} migration/>
}
