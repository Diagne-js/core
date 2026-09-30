<div>
  <h1>Button showcase</h1>
  <div>
    <Button  variant="primary" size="sm" content="Primary" />
    <Button variant="secondary" size="md" content="Secondary" />
    <Button variant="ghost" size="lg" prefix="✨ " content="Ghost" />
    <Button variant="danger" size="lg" content="Delete" suffix=" →" disabled={true} />
  </div>
</div>

<script>
  import Button from './components/Button.di'
  const text: string =  4
</script>