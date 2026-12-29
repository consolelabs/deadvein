class Deadvein < Formula
  desc "See every connection your Mac makes, and cut the ones you don't want"
  homepage "{{homepage}}"
  url "{{repo}}/releases/download/v{{version}}/{{tarball}}"
  sha256 "{{sha256}}"
  license "{{license}}"

  depends_on arch: :arm64
  depends_on macos: :{{macosName}}

  def install
    bin.install "deadvein"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/deadvein --version")
  end
end
