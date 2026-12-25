#!/usr/bin/env bash
# Mở (hoặc cập nhật) pull request đưa bản mới lên prod, ở repo devops-lab-gitops.
# Chạy ở thư mục gốc của devops-lab, cần đủ lịch sử Git.
#
# Biến cần có: SHA (commit vừa build image), GITOPS_DIR (nơi đã clone devops-lab-gitops),
# SOURCE_REPO (chủ/tên repo code), GH_TOKEN (ghi được vào devops-lab-gitops).
set -euo pipefail

branch=release/devops-lab
short=${SHA:0:7}
changed=()
links=""

for service in payments orders; do
  file="$GITOPS_DIR/values/$service.yaml"
  current=$(sed -n 's/^  tag: //p' "$file")
  # So với bản prod đang chạy, không phải với commit trước, để không sót bản nào chưa được đưa lên.
  if git diff --quiet "$current" "$SHA" -- "services/$service"; then
    echo "$service: code không đổi so với prod (${current:0:7})"
    continue
  fi
  sed -i "s/^  tag: .*/  tag: $SHA/" "$file"
  changed+=("$service")
  links+="- \`$service\`: [${current:0:7} → $short](https://github.com/$SOURCE_REPO/compare/$current...$SHA)"$'\n'
done

if [ ${#changed[@]} -eq 0 ]; then
  echo "Không có gì để đưa lên prod"
  exit 0
fi

names=$(IFS=,; echo "${changed[*]}")
title="release: ${names//,/ and } $short"
body="Đưa bản mới lên prod. Merge xong Argo CD tự đồng bộ, muốn quay lại thì revert.

$links"

cd "$GITOPS_DIR"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git switch --quiet --force-create "$branch"
git commit --quiet --all --message "$title"
# Chỉ giữ một pull request, luôn là bản mới nhất. Nhánh này chỉ CI ghi vào.
git push --quiet --force origin "$branch"

url=$(gh pr list --head "$branch" --state open --json url --jq '.[0].url // empty')
if [ -n "$url" ]; then
  gh pr edit "$url" --title "$title" --body "$body"
else
  url=$(gh pr create --base main --head "$branch" --title "$title" --body "$body")
fi
echo "Pull request: $url" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
